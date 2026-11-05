"use client";

import { useState, useRef, type FormEvent } from "react";

async function browserFingerprint(): Promise<string | undefined> {
  try {
    // The package is a browser-only optional signal. Authentication still works
    // if it is blocked or unavailable, and server-side account signals remain.
    // @ts-ignore The locked package supplies its own declarations after install.
    const FingerprintJS = (await import("@fingerprintjs/fingerprintjs"))
      .default as {
      load(options: { monitoring: false }): Promise<{
        get(): Promise<{ visitorId: string }>;
      }>;
    };
    const agent = await FingerprintJS.load({ monitoring: false });
    const result = await Promise.race([
      agent.get(),
      new Promise<never>((_, reject) =>
        window.setTimeout(
          () => reject(new Error("fingerprint timeout")),
          2_500,
        ),
      ),
    ]);
    return result.visitorId;
  } catch {
    return undefined;
  }
}

type Step = "identifier" | "code";
type Channel = "email" | "phone";

export interface OtpFormProps {
  /** Heading shown at the top of the form */
  heading: string;
  /** Sub-heading / description */
  description: string;
  /** Where to redirect after successful sign-in (path on this origin) */
  returnTo?: string;
  /** Whether the form is being used for sign-up (copy tweaks only — flow is identical) */
  mode?: "signin" | "signup";
  /** Seller onboarding requires the verified email used by the marketplace identity boundary. */
  emailOnly?: boolean;
}

/**
 * OtpForm — TCGRec-native passwordless authentication form.
 *
 * Step 1: user enters email or phone → POST /api/auth/otp/send
 * Step 2: user enters 6-digit code  → POST /api/auth/otp/verify
 *
 * Styled entirely with TCGRec's plain CSS design tokens (.auth-shell, .form-card,
 * .button, .field).  No Tailwind or Radix dependencies.
 *
 * Both sign-in and sign-up use this component — for a passwordless OTP system
 * the two flows are identical; the mode prop only changes the heading/copy.
 */
export function OtpForm({
  heading,
  description,
  returnTo = "/",
  mode = "signin",
  emailOnly = false,
}: OtpFormProps) {
  const [step, setStep] = useState<Step>("identifier");
  const [channel, setChannel] = useState<Channel>("email");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const codeInputRef = useRef<HTMLInputElement>(null);

  // ── Step 1: send OTP ──────────────────────────────────────────────────────
  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError(
        emailOnly
          ? "Please enter your email address."
          : "Please enter your email address or phone number.",
      );
      return;
    }
    if (emailOnly && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      setError("Enter a valid email address to create a seller account.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), channel }),
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        setError(data.error ?? "Could not send code. Try again.");
        return;
      }
      setSent(true);
      setStep("code");
      // Focus the code input once it mounts
      requestAnimationFrame(() => codeInputRef.current?.focus());
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Step 2: verify OTP ────────────────────────────────────────────────────
  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.trim().length < 4) {
      setError("Enter the code we sent you.");
      return;
    }
    setSubmitting(true);
    try {
      const fingerprint = await browserFingerprint();
      const res = await fetch(
        recoveryMode ? "/api/auth/recovery/verify" : "/api/auth/otp/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: identifier.trim(),
            code: code.trim(),
            channel,
            ...(fingerprint
              ? { riskContext: { browserFingerprint: fingerprint } }
              : {}),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        setError(data.error ?? "Incorrect or expired code. Try again.");
        return;
      }
      // Success — navigate to returnTo (hard navigate so session cookies apply)
      window.location.href = returnTo;
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Detect channel from identifier input ──────────────────────────────────
  function handleIdentifierChange(value: string) {
    setIdentifier(value);
    if (emailOnly) {
      setChannel("email");
      return;
    }
    // Heuristic: if it looks like a phone number, switch channel
    const looksLikePhone =
      /^[+\d\s\-()]{7,}$/.test(value.trim()) && !value.includes("@");
    setChannel(looksLikePhone ? "phone" : "email");
  }

  const channelLabel = channel === "email" ? "email" : "phone";

  async function signInWithPasskey() {
    if (!identifier.trim() || !identifier.includes("@")) {
      setError("Enter your account email before using a passkey.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const optionsResponse = await fetch("/api/auth/passkey/options", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "authenticate",
          identifier: identifier.trim(),
        }),
      });
      const payload = await optionsResponse.json();
      if (!optionsResponse.ok)
        throw new Error(payload.error ?? "Could not start passkey sign-in.");
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const credential = await startAuthentication(payload.options);
      const verify = await fetch("/api/auth/passkey/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "authenticate", response: credential }),
      });
      const result = await verify.json();
      if (!verify.ok)
        throw new Error(result.error ?? "Passkey sign-in failed.");
      window.location.href = returnTo;
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Passkey sign-in failed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="form-card">
        <p className="eyebrow eyebrow--mint">
          {mode === "signup" ? "Create account" : "Welcome back"}
        </p>
        <h1>{heading}</h1>
        <p>{description}</p>

        {/* ── Step 1: Identifier ─────────────────────────────────────────── */}
        {step === "identifier" && (
          <form onSubmit={handleSendOtp} noValidate>
            <label>
              {emailOnly ? "Email address" : "Email or phone number"}
              <input
                className="field"
                type={emailOnly ? "email" : "text"}
                autoComplete="username"
                inputMode="email"
                value={identifier}
                onChange={(e) => handleIdentifierChange(e.target.value)}
                placeholder="you@example.com"
                disabled={submitting}
                required
              />
            </label>

            {error && (
              <p
                role="alert"
                className="form-note"
                style={{ color: "#7c2d2d", background: "#fef2f2" }}
              >
                {error}
              </p>
            )}

            <button
              className="button"
              type="submit"
              disabled={submitting || !identifier.trim()}
            >
              {submitting ? "Sending…" : `Send code via ${channelLabel}`}
            </button>

            {mode === "signin" && !emailOnly && (
              <>
                <button
                  className="button button--outline"
                  type="button"
                  disabled={submitting || recoveryMode}
                  onClick={signInWithPasskey}
                  style={{ marginTop: 10 }}
                >
                  Sign in with a passkey
                </button>
                <button
                  className="button button--outline"
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setRecoveryMode((current) => !current);
                    setError(null);
                  }}
                  style={{ marginTop: 10 }}
                >
                  {recoveryMode
                    ? "Use my primary sign-in"
                    : "Use a recovery email or phone"}
                </button>
              </>
            )}

            <p className="form-note">
              {recoveryMode
                ? "Enter a verified backup channel to recover the original account."
                : "We'll send a one-time code — no password needed."}
            </p>
          </form>
        )}

        {/* ── Step 2: Code entry ─────────────────────────────────────────── */}
        {step === "code" && (
          <form onSubmit={handleVerifyOtp} noValidate>
            <p className="form-note">
              ✓ Code sent to <strong>{identifier}</strong>
            </p>

            <label>
              Verification code
              <input
                ref={codeInputRef}
                className="field"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={8}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                disabled={submitting}
                required
              />
            </label>

            {error && (
              <p
                role="alert"
                className="form-note"
                style={{ color: "#7c2d2d", background: "#fef2f2" }}
              >
                {error}
              </p>
            )}

            <button
              className="button"
              type="submit"
              disabled={submitting || code.trim().length < 4}
            >
              {submitting
                ? "Verifying…"
                : mode === "signup"
                  ? "Create account"
                  : "Sign in"}
            </button>

            <button
              type="button"
              className="button button--outline"
              style={{ marginTop: 10 }}
              disabled={submitting}
              onClick={() => {
                setStep("identifier");
                setCode("");
                setError(null);
                setSent(false);
              }}
            >
              ← Use a different address
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
