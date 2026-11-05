"use client";

import { useEffect, useState } from "react";
import { BarChart3, Database, Megaphone, ShieldCheck } from "lucide-react";
import type { ConsentMethod } from "@repo/cookie-consent";
import {
  defaultPrivacyPreferences,
  persistPrivacyPreferences,
  readPrivacyPreferences,
  tcgConsentConfig,
  type PrivacyPreferences,
} from "@/lib/privacy-preferences.mjs";

const choices = [
  {
    key: "essential" as const,
    title: "Essential site operation",
    description: tcgConsentConfig.categories[0].description,
    icon: ShieldCheck,
  },
  {
    key: "functional" as const,
    title: "Functional storage",
    description: tcgConsentConfig.categories[1].description,
    icon: Database,
  },
  {
    key: "analytics" as const,
    title: "Product analytics",
    description: tcgConsentConfig.categories[2].description,
    icon: BarChart3,
  },
  {
    key: "marketing" as const,
    title: "Marketing measurement",
    description: tcgConsentConfig.categories[3].description,
    icon: Megaphone,
  },
];

export function PrivacySettings() {
  const [preferences, setPreferences] = useState<PrivacyPreferences>({
    ...defaultPrivacyPreferences,
  });
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setPreferences(readPrivacyPreferences());
    setReady(true);
  }, []);

  function save(
    next = preferences,
    messageText = "Privacy preferences saved.",
    method: ConsentMethod = "custom",
  ) {
    const saved = persistPrivacyPreferences(next, { method });
    setPreferences(saved);
    setMessage(messageText);
  }

  return (
    <section
      className="privacy-settings"
      id="privacy-settings"
      aria-labelledby="privacy-settings-heading"
    >
      <div className="privacy-settings__heading">
        <div>
          <p className="eyebrow">Your privacy controls</p>
          <h2 id="privacy-settings-heading">
            Choose what this browser remembers
          </h2>
        </div>
        <span className="privacy-settings__device">
          Applies to this browser
        </span>
      </div>
      <p className="privacy-settings__intro">
        Essential storage remains active so TCGRec can remember this choice. You
        can return here at any time to change it.
      </p>

      <div className="preference-list">
        {choices.map(({ key, title, description, icon: Icon }) => (
          <label className="preference-row" key={key}>
            <span className="preference-row__icon">
              <Icon aria-hidden="true" />
            </span>
            <span className="preference-row__copy">
              <strong>{title}</strong>
              <span>{description}</span>
            </span>
            <input
              type="checkbox"
              checked={preferences[key]}
              disabled={
                !ready ||
                key === "essential" ||
                (key === "marketing" && preferences.gpc)
              }
              onChange={(event) => {
                setPreferences((current) => ({
                  ...current,
                  [key]: event.target.checked,
                }));
                setMessage("");
              }}
            />
          </label>
        ))}
      </div>

      <div className="privacy-settings__actions">
        <button
          className="button"
          type="button"
          disabled={!ready}
          onClick={() => save()}
        >
          Save preferences
        </button>
        <button
          className="button button--outline"
          type="button"
          disabled={!ready}
          onClick={() =>
            save(
              {
                ...preferences,
                functional: false,
                analytics: false,
                marketing: false,
              },
              "Optional storage rejected; saved deck drafts and the shopping list were removed.",
              "reject-all",
            )
          }
        >
          Reject optional
        </button>
        <button
          className="button button--outline"
          type="button"
          disabled={!ready}
          onClick={() =>
            save(
              {
                ...preferences,
                functional: true,
                analytics: true,
                marketing: true,
              },
              preferences.gpc
                ? "Functional and analytics allowed; Global Privacy Control keeps marketing off."
                : "All privacy categories allowed.",
              "accept-all",
            )
          }
        >
          Allow all
        </button>
      </div>
      <p className="privacy-settings__status" role="status" aria-live="polite">
        {message}
      </p>

      <details className="privacy-settings__technologies">
        <summary>View TCGRec cookies and browser storage</summary>
        <div className="privacy-settings__technology-list">
          {tcgConsentConfig.technologies.map((technology) => (
            <article key={technology.id}>
              <strong>{technology.name}</strong>
              <span>
                {technology.category} · {technology.kind} ·{" "}
                {technology.duration}
              </span>
              <p>{technology.purpose}</p>
            </article>
          ))}
        </div>
      </details>
    </section>
  );
}
