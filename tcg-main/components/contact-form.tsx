"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";
import { contactTopics } from "@/lib/contact.mjs";

type Status = "idle" | "sending" | "success" | "error";

export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");

    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !result.success) {
        setError(result.error ?? "Your message could not be sent. Try again.");
        setStatus("error");
        return;
      }

      form.reset();
      setStatus("success");
    } catch {
      setError("Unable to send your message. Check your connection and try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <section className="contact-card contact-success" aria-live="polite">
        <span className="contact-success__icon">
          <CheckCircle2 aria-hidden="true" />
        </span>
        <p className="eyebrow">Message received</p>
        <h2>Thanks for reaching out.</h2>
        <p>We’ll review your note and reply to the email address you provided.</p>
        <button className="button button--outline" onClick={() => setStatus("idle")}>
          Send another message
        </button>
      </section>
    );
  }

  return (
    <section className="contact-card" aria-labelledby="contact-form-heading">
      <div className="contact-card__heading">
        <span><Mail aria-hidden="true" /></span>
        <div>
          <p className="eyebrow">Direct to our team</p>
          <h2 id="contact-form-heading">Send a message</h2>
        </div>
      </div>
      <p className="contact-card__intro">
        Share enough context for us to understand what you were trying to do.
        We typically reply within 1–2 business days.
      </p>

      <form className="contact-form" onSubmit={submit}>
        <div className="contact-form__row">
          <label>
            Name
            <input
              className="field"
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              placeholder="Your name"
              required
              disabled={status === "sending"}
            />
          </label>
          <label>
            Email
            <input
              className="field"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="you@example.com"
              required
              disabled={status === "sending"}
            />
          </label>
        </div>

        <label>
          What can we help with?
          <select
            className="field"
            name="topic"
            defaultValue="product-feedback"
            required
            disabled={status === "sending"}
          >
            {contactTopics.map((topic) => (
              <option key={topic.value} value={topic.value}>
                {topic.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Message
          <textarea
            className="field contact-form__message"
            name="message"
            minLength={10}
            maxLength={5000}
            rows={7}
            placeholder="Tell us what you’re building, what happened, or what you’d like to see next…"
            required
            disabled={status === "sending"}
          />
        </label>

        <label className="contact-form__honeypot" aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>

        {status === "error" && (
          <p className="contact-form__error" role="alert">
            {error}
          </p>
        )}

        <button className="button" type="submit" disabled={status === "sending"}>
          <Send size={17} aria-hidden="true" />
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
      </form>
    </section>
  );
}
