"use client";

import Link from "next/link";
import {
  ConsentManager,
  ConsentSettingsButton,
  type ConsentSettingsButtonProps,
} from "@repo/cookie-consent/react";
import { tcgConsentConfig } from "@/lib/privacy-preferences.mjs";

export function CookieConsentBanner() {
  return (
    <ConsentManager config={tcgConsentConfig}>
      {({
        preferences,
        setPreferences,
        visible,
        showDetails,
        setShowDetails,
        save,
      }) =>
        visible ? (
          <section
            className="cookie-banner"
            role="dialog"
            aria-modal="false"
            aria-labelledby="cookie-banner-title"
            aria-describedby="cookie-banner-description"
          >
            <div className="cookie-banner__inner">
              <div className="cookie-banner__copy">
                <p className="eyebrow">Privacy choices</p>
                <h2 id="cookie-banner-title">
                  You choose what this browser remembers
                </h2>
                <p id="cookie-banner-description">
                  TCGRec uses necessary cookies and storage for requested
                  services. With permission, it can also remember decks and
                  shopping lists. Analytics and marketing are off unless you opt
                  in. See the{" "}
                  <Link href="/privacy">privacy and storage notice</Link>.
                </p>
              </div>

              {showDetails && (
                <div
                  className="cookie-banner__choices"
                  aria-label="Cookie categories"
                >
                  {tcgConsentConfig.categories.map((category) => {
                    const technologyCount =
                      tcgConsentConfig.technologies.filter(
                        (technology) => technology.category === category.key,
                      ).length;
                    const isMarketingBlocked =
                      category.key === "marketing" && preferences.gpc;
                    return (
                      <label
                        className="cookie-banner__choice"
                        key={category.key}
                      >
                        <span>
                          <strong>{category.title}</strong>
                          <small>
                            {category.description}{" "}
                            {technologyCount > 0 &&
                              `(${technologyCount} declared)`}
                            {isMarketingBlocked &&
                              " Your browser's Global Privacy Control keeps this off."}
                          </small>
                        </span>
                        <input
                          type="checkbox"
                          checked={preferences[category.key]}
                          disabled={category.required || isMarketingBlocked}
                          onChange={(event) =>
                            setPreferences((current) => ({
                              ...current,
                              [category.key]: event.target.checked,
                            }))
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="cookie-banner__actions">
                <button
                  className="cookie-banner__decision"
                  type="button"
                  onClick={() =>
                    save(
                      { functional: false, analytics: false, marketing: false },
                      "reject-all",
                    )
                  }
                >
                  Reject optional
                </button>
                <button
                  className="cookie-banner__decision"
                  type="button"
                  onClick={() =>
                    save(
                      { functional: true, analytics: true, marketing: true },
                      "accept-all",
                    )
                  }
                >
                  Accept all
                </button>
                {showDetails ? (
                  <button
                    className="button button--outline"
                    type="button"
                    onClick={() =>
                      save(
                        {
                          functional: preferences.functional,
                          analytics: preferences.analytics,
                          marketing: preferences.marketing,
                        },
                        "custom",
                      )
                    }
                  >
                    Save choices
                  </button>
                ) : (
                  <button
                    className="button button--outline"
                    type="button"
                    onClick={() => setShowDetails(true)}
                    aria-expanded="false"
                  >
                    Manage choices
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : null
      }
    </ConsentManager>
  );
}

export function CookieSettingsButton({
  className = "footer-cookie-button",
  children = "Cookie settings",
  ...props
}: Omit<ConsentSettingsButtonProps, "config">) {
  return (
    <ConsentSettingsButton
      {...props}
      config={tcgConsentConfig}
      className={className}
    >
      {children}
    </ConsentSettingsButton>
  );
}
