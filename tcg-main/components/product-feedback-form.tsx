"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  LogIn,
  Send,
} from "lucide-react";

type FeedbackKind = "bug" | "feature";
type SessionUser = { id?: string; name?: string | null; email?: string | null };
type SessionState = "loading" | "signed-out" | "signed-in";
type SubmitState = "idle" | "sending" | "success" | "error";

export function ProductFeedbackForm({
  returnTo = "/feedback",
}: {
  returnTo?: string;
}) {
  const [sessionState, setSessionState] = useState<SessionState>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { user: null }))
      .then((session: { user?: SessionUser | null }) => {
        if (!active) return;
        setUser(session.user ?? null);
        setSessionState(session.user?.id ? "signed-in" : "signed-out");
      })
      .catch(() => active && setSessionState("signed-out"));
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitState("sending");
    setError("");

    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const details = String(data.get("details") ?? "").trim();
    const context = String(data.get("context") ?? "").trim();
    const description = context
      ? `${details}\n\nWhere this matters: ${context}`
      : details;
    const pageContext =
      typeof window === "undefined" ? "/feedback" : window.location.pathname;
    const payload =
      kind === "bug"
        ? {
            kind,
            payload: {
              title,
              description,
              sourceSite: "TCGREC",
              url:
                typeof window === "undefined"
                  ? undefined
                  : window.location.href,
              pathname: pageContext,
            },
          }
        : {
            kind,
            payload: {
              summary: `${title}\n\n${description}`,
              messages: [
                { role: "user", content: `${title}\n\n${description}` },
              ],
              sourceSite: "TCGREC",
              name: user?.name ?? undefined,
              email: user?.email ?? undefined,
            },
          };

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
        id?: string;
      };
      if (!response.ok || !result.success) {
        if (response.status === 401) setSessionState("signed-out");
        throw new Error(
          result.error ?? "Your feedback could not be submitted.",
        );
      }
      setReference(result.id ?? "");
      setSubmitState("success");
      form.reset();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Your feedback could not be submitted.",
      );
      setSubmitState("error");
    }
  }

  if (sessionState === "loading") {
    return (
      <section
        className="feedback-card feedback-card--loading"
        aria-live="polite"
      >
        <Loader2 aria-hidden="true" />
        <p>Checking your account…</p>
      </section>
    );
  }

  if (sessionState === "signed-out") {
    const encodedReturnTo = encodeURIComponent(returnTo);
    return (
      <section
        className="feedback-card feedback-signup"
        aria-labelledby="feedback-signup-title"
      >
        <span className="feedback-card__icon">
          <LogIn aria-hidden="true" />
        </span>
        <p className="eyebrow">Your feedback has a home</p>
        <h2 id="feedback-signup-title">
          Create a free account to join the feedback group.
        </h2>
        <p>
          Account feedback gives us a reliable way to ask a follow-up, share
          progress, and tell you when your idea ships. Signup takes one email
          code—no password.
        </p>
        <div className="feedback-signup__actions">
          <Link
            className="button"
            href={`/auth/signup?returnTo=${encodedReturnTo}`}
          >
            Create my account
          </Link>
          <Link
            className="button button--outline"
            href={`/auth/signin?returnTo=${encodedReturnTo}`}
          >
            I already have an account
          </Link>
        </div>
      </section>
    );
  }

  if (submitState === "success") {
    return (
      <section className="feedback-card feedback-success" aria-live="polite">
        <span className="feedback-card__icon">
          <CheckCircle2 aria-hidden="true" />
        </span>
        <p className="eyebrow">Sent to the product team</p>
        <h2>Thank you. This is exactly how TCGRec gets better.</h2>
        <p>
          We’ll review your {kind === "bug" ? "report" : "idea"} and use your
          account email if a follow-up would help.
          {reference ? ` Reference: ${reference.slice(-6).toUpperCase()}.` : ""}
        </p>
        <button
          className="button button--outline"
          type="button"
          onClick={() => {
            setSubmitState("idle");
            setReference("");
          }}
        >
          Share another thought
        </button>
      </section>
    );
  }

  const sending = submitState === "sending";
  return (
    <section className="feedback-card" aria-labelledby="feedback-form-title">
      <div className="feedback-card__heading">
        <span className="feedback-card__icon">
          {kind === "bug" ? (
            <Bug aria-hidden="true" />
          ) : (
            <Lightbulb aria-hidden="true" />
          )}
        </span>
        <div>
          <p className="eyebrow">
            Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
          </p>
          <h2 id="feedback-form-title">What should we know?</h2>
        </div>
      </div>

      <div className="feedback-kind" role="group" aria-label="Feedback type">
        <button
          type="button"
          className={kind === "bug" ? "is-active" : ""}
          aria-pressed={kind === "bug"}
          onClick={() => setKind("bug")}
          disabled={sending}
        >
          <Bug aria-hidden="true" /> Something isn’t working
        </button>
        <button
          type="button"
          className={kind === "feature" ? "is-active" : ""}
          aria-pressed={kind === "feature"}
          onClick={() => setKind("feature")}
          disabled={sending}
        >
          <Lightbulb aria-hidden="true" /> I have an idea
        </button>
      </div>

      <form className="feedback-form" onSubmit={submit}>
        <label>
          {kind === "bug"
            ? "What went wrong?"
            : "What would you like TCGRec to do?"}
          <input
            className="field"
            name="title"
            minLength={3}
            maxLength={160}
            placeholder={
              kind === "bug"
                ? "Cards disappear after I sort"
                : "Compare two decks side by side"
            }
            required
            disabled={sending}
          />
        </label>
        <label>
          {kind === "bug"
            ? "What happened, and what did you expect?"
            : "How would this help you?"}
          <textarea
            className="field feedback-form__details"
            name="details"
            minLength={10}
            maxLength={4_500}
            placeholder={
              kind === "bug"
                ? "I was on… I tapped… I expected…"
                : "I’m trying to… This would save me…"
            }
            required
            disabled={sending}
          />
        </label>
        <label>
          Where do you use this? <span>Optional</span>
          <input
            className="field"
            name="context"
            maxLength={300}
            placeholder="Example: Magic deck building on my phone"
            disabled={sending}
          />
        </label>
        <p className="feedback-privacy">
          We attach your account and this page’s address so we can understand
          the report. Never include passwords, verification codes, or payment
          details.
        </p>
        {error && (
          <p className="feedback-form__error" role="alert">
            {error}
          </p>
        )}
        <button className="button" type="submit" disabled={sending}>
          {sending ? (
            <>
              <Loader2 className="feedback-spinner" aria-hidden="true" />{" "}
              Sending…
            </>
          ) : (
            <>
              <Send aria-hidden="true" /> Send feedback
            </>
          )}
        </button>
      </form>
    </section>
  );
}
