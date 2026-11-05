"use client";

import { FormEvent, useState } from "react";

export function OtpForm({ returnTo }: { returnTo: string }) {
  const [step, setStep] = useState<"identifier" | "code">("identifier");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const channel = /^[+\d\s()-]{7,}$/.test(identifier.trim()) && !identifier.includes("@")
    ? "phone"
    : "email";

  async function submit(path: string, body: Record<string, string>) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok || result.ok === false) throw new Error(result.error ?? "Request failed.");
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Request failed.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (await submit("/api/auth/otp/send", { identifier: identifier.trim(), channel })) setStep("code");
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (await submit("/api/auth/otp/verify", { identifier: identifier.trim(), channel, code })) {
      window.location.assign(returnTo);
    }
  }

  return (
    <form className="auth-card" onSubmit={step === "identifier" ? send : verify}>
      <div className="brand-mark" aria-hidden="true">TCG<span>REC</span></div>
      <p className="eyebrow">Restricted operations</p>
      <h1>Operations sign in</h1>
      <p className="lede">Use your existing TCGRec account. Administrator or site moderation access is checked again after verification.</p>
      {step === "identifier" ? (
        <label>
          Email or phone number
          <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" required />
        </label>
      ) : (
        <>
          <p className="notice">A one-time code was sent to <strong>{identifier}</strong>.</p>
          <label>
            Verification code
            <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="one-time-code" maxLength={8} required />
          </label>
        </>
      )}
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      <button className="button" disabled={pending || !identifier.trim() || (step === "code" && code.length < 4)}>
        {pending ? "Working…" : step === "identifier" ? "Send secure code" : "Verify and continue"}
      </button>
      {step === "code" && (
        <button className="button button--ghost" type="button" onClick={() => { setStep("identifier"); setError(""); setCode(""); }}>
          Use another account
        </button>
      )}
    </form>
  );
}
