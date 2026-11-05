"use client";

import { useEffect, useState, type FormEvent } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import {
  Accessibility,
  Bell,
  Download,
  KeyRound,
  MapPin,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";

type RecordItem = Record<string, any>;
type AccountControls = {
  notifications: RecordItem[];
  savedAddresses: RecordItem[];
  accessibilityProfile: Record<string, boolean>;
  recoveryChannels: RecordItem[];
  badges: string[];
  passkeys: RecordItem[];
  devices: RecordItem[];
};

export function AccountControlCenter({
  email,
  phone,
}: {
  email?: string | null;
  phone?: string | null;
}) {
  const [account, setAccount] = useState<AccountControls | null>(null);
  const [message, setMessage] = useState("");
  const [stepUp, setStepUp] = useState<"idle" | "sent" | "verified">("idle");
  const [recoverySent, setRecoverySent] = useState(false);
  async function load() {
    const response = await fetch("/api/account", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok)
      throw new Error(data.error ?? "Could not load account controls.");
    setAccount(data.account);
  }
  useEffect(() => {
    void load().catch((error) => setMessage(error.message));
  }, []);
  async function action(body: unknown) {
    setMessage("");
    const response = await fetch("/api/account", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      if (data.code === "step_up_required")
        setMessage("Reverify in the security panel, then try again.");
      throw new Error(data.error ?? "Could not save this change.");
    }
    if (data.account) setAccount(data.account);
    return data;
  }
  const identifier = email ?? phone ?? "";
  const channel = email ? "email" : "phone";
  async function sendStepUp() {
    const response = await fetch("/api/auth/otp/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier, channel }),
    });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error ?? "Could not send a code.");
    setStepUp("sent");
    setMessage(`Code sent to ${identifier}.`);
  }
  async function verifyStepUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        identifier,
        channel,
        code: form.get("code"),
        purpose: "step-up",
      }),
    });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error ?? "Could not reverify.");
    setStepUp("verified");
    setMessage("Sensitive changes are unlocked for 10 minutes.");
  }
  async function addPasskey() {
    try {
      const name = window.prompt("Name this passkey", "This device")?.trim();
      if (!name) return;
      const optionsResponse = await fetch("/api/auth/passkey/options", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "register", deviceName: name }),
      });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) throw new Error(options.error);
      const credential = await startRegistration(options.options);
      const verify = await fetch("/api/auth/passkey/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "register",
          deviceName: name,
          response: credential,
        }),
      });
      const result = await verify.json();
      if (!verify.ok) throw new Error(result.error);
      await load();
      setMessage("Passkey added.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not add passkey.",
      );
    }
  }
  if (!account)
    return (
      <section className="account-control-center">
        <p>{message || "Loading account controls…"}</p>
      </section>
    );
  return (
    <section className="account-control-center">
      <div className="account-control-grid">
        <article className="account-panel account-panel--wide">
          <header>
            <ShieldCheck />
            <div>
              <p className="eyebrow">Step-up authentication</p>
              <h2>Reverify sensitive changes</h2>
            </div>
          </header>
          <p>
            Payout, address, recovery, passkey, device, export, and deletion
            changes require a fresh code.
          </p>
          {stepUp === "idle" && (
            <button className="button button--small" onClick={sendStepUp}>
              Send reverification code
            </button>
          )}
          {stepUp === "sent" && (
            <form className="account-inline-form" onSubmit={verifyStepUp}>
              <input
                className="field"
                name="code"
                inputMode="numeric"
                maxLength={8}
                placeholder="Verification code"
                required
              />
              <button className="button button--small">Verify</button>
            </form>
          )}
          {stepUp === "verified" && (
            <p className="account-success">
              Sensitive changes unlocked for 10 minutes.
            </p>
          )}
        </article>

        <article className="account-panel account-panel--wide">
          <header>
            <Bell />
            <div>
              <p className="eyebrow">Notifications</p>
              <h2>Delivery by trigger</h2>
            </div>
          </header>
          <div className="notification-preference-list">
            {account.notifications.map((item) => (
              <form
                key={item.key}
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  void action({
                    action: "notifications.update",
                    triggerKey: item.key,
                    inAppMode: data.get("inAppMode"),
                    emailMode: data.get("emailMode"),
                    smsMode: data.get("smsMode"),
                    pushMode: data.get("pushMode"),
                  })
                    .then(() => setMessage(`${item.label} preferences saved.`))
                    .catch((error) => setMessage(error.message));
                }}
              >
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </div>
                {(["inApp", "email", "sms", "push"] as const).map((channel) => (
                  <label key={channel}>
                    {channel === "inApp" ? "In-app" : channel.toUpperCase()}
                    <select
                      name={`${channel}Mode`}
                      defaultValue={
                        item.preferences?.[`${channel}Mode`] ?? "OFF"
                      }
                      disabled={
                        !item.channels.includes(
                          channel === "inApp"
                            ? "IN_APP"
                            : channel.toUpperCase(),
                        )
                      }
                    >
                      <option value="OFF">Off</option>
                      <option value="IMMEDIATE">Immediate</option>
                      {channel !== "inApp" && (
                        <option value="DAILY">Daily digest</option>
                      )}
                    </select>
                  </label>
                ))}
                <button className="button button--small">Save</button>
              </form>
            ))}
          </div>
        </article>

        <article className="account-panel account-panel--wide">
          <header>
            <MapPin />
            <div>
              <p className="eyebrow">Checkout</p>
              <h2>Saved shipping addresses</h2>
            </div>
          </header>
          <form
            className="account-address-form"
            onSubmit={(event) => {
              event.preventDefault();
              const d = new FormData(event.currentTarget);
              void action({
                action: "address.save",
                address: {
                  label: d.get("label"),
                  firstName: d.get("firstName"),
                  lastName: d.get("lastName"),
                  address1: d.get("address1"),
                  address2: d.get("address2"),
                  city: d.get("city"),
                  region: d.get("region"),
                  postalCode: d.get("postalCode"),
                  countryCode: d.get("countryCode"),
                  isDefault: d.get("isDefault") === "on",
                },
              })
                .then(() => {
                  event.currentTarget.reset();
                  setMessage("Validated address saved.");
                })
                .catch((error) => setMessage(error.message));
            }}
          >
            {[
              ["label", "Label"],
              ["firstName", "First name"],
              ["lastName", "Last name"],
              ["address1", "Street address"],
              ["address2", "Unit / suite"],
              ["city", "City"],
              ["region", "State / region"],
              ["postalCode", "Postal code"],
              ["countryCode", "Country code"],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  className="field"
                  name={name}
                  defaultValue={name === "countryCode" ? "US" : ""}
                  required={name !== "address2"}
                />
              </label>
            ))}
            <label className="check-row">
              <input type="checkbox" name="isDefault" /> Checkout default
            </label>
            <button className="button button--small">Validate and save</button>
          </form>
          <ul className="account-record-list">
            {account.savedAddresses.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>
                    {item.label}
                    {item.isDefault ? " · Default" : ""}
                  </strong>
                  <small>
                    {item.address1}, {item.city}, {item.region}{" "}
                    {item.postalCode}
                  </small>
                </span>
                <button
                  onClick={() =>
                    void action({
                      action: "address.remove",
                      id: item.id,
                    }).catch((error) => setMessage(error.message))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="account-panel">
          <header>
            <Accessibility />
            <div>
              <p className="eyebrow">Accessibility</p>
              <h2>Display profile</h2>
            </div>
          </header>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const d = new FormData(event.currentTarget);
              void action({
                action: "accessibility.update",
                profile: {
                  reducedMotion: d.get("reducedMotion") === "on",
                  largerType: d.get("largerType") === "on",
                  highContrast: d.get("highContrast") === "on",
                  imageDescriptions: d.get("imageDescriptions") === "on",
                },
              })
                .then(() => {
                  document.documentElement.dataset.accessibility = [
                    ...d.keys(),
                  ].join(" ");
                  setMessage("Accessibility profile saved.");
                })
                .catch((error) => setMessage(error.message));
            }}
          >
            {[
              ["reducedMotion", "Reduced motion"],
              ["largerType", "Larger type"],
              ["highContrast", "Higher contrast"],
              ["imageDescriptions", "Prefer image descriptions"],
            ].map(([name, label]) => (
              <label className="check-row" key={name}>
                <input
                  type="checkbox"
                  name={name}
                  defaultChecked={account.accessibilityProfile[name]}
                />{" "}
                {label}
              </label>
            ))}
            <button className="button button--small">Save profile</button>
          </form>
        </article>

        <article className="account-panel">
          <header>
            <KeyRound />
            <div>
              <p className="eyebrow">Passkeys</p>
              <h2>Passwordless devices</h2>
            </div>
          </header>
          <button className="button button--small" onClick={addPasskey}>
            Add this device
          </button>
          <ul className="account-record-list">
            {account.passkeys.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.deviceName}</strong>
                  <small>
                    Added {new Date(item.createdAt).toLocaleDateString()}
                  </small>
                </span>
                <button
                  onClick={() =>
                    void action({
                      action: "passkey.remove",
                      id: item.id,
                    }).catch((error) => setMessage(error.message))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="account-panel">
          <header>
            <Smartphone />
            <div>
              <p className="eyebrow">Sessions & devices</p>
              <h2>Recent sign-ins</h2>
            </div>
          </header>
          <ul className="account-record-list">
            {account.devices.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>
                    {item.current ? "This device" : "Recognized device"}
                  </strong>
                  <small>
                    Last used {new Date(item.lastSeenAt).toLocaleString()} ·{" "}
                    {item.signInCount} sign-ins
                  </small>
                </span>
                {!item.revokedAt && (
                  <button
                    onClick={() =>
                      void action({ action: "device.revoke", id: item.id })
                        .then(() => {
                          if (item.current) window.location.href = "/";
                        })
                        .catch((error) => setMessage(error.message))
                    }
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        </article>

        <article className="account-panel">
          <header>
            <ShieldCheck />
            <div>
              <p className="eyebrow">Recovery & badges</p>
              <h2>Trusted account signals</h2>
            </div>
          </header>
          <div className="badge-row">
            {account.badges.map((badge) => (
              <span key={badge}>{badge.replaceAll("_", " ")}</span>
            ))}
          </div>
          <form
            className="account-recovery-form"
            onSubmit={(event) => {
              event.preventDefault();
              const d = new FormData(event.currentTarget);
              void action({
                action: "recovery.add",
                channel: d.get("channel"),
                value: d.get("value"),
                code: d.get("code"),
              })
                .then(() => {
                  event.currentTarget.reset();
                  setRecoverySent(false);
                  setMessage("Verified recovery channel saved.");
                })
                .catch((error) => setMessage(error.message));
            }}
          >
            <select className="field" name="channel">
              <option value="EMAIL">Backup email</option>
              <option value="SMS">Backup phone</option>
            </select>
            <input
              className="field"
              name="value"
              placeholder="Recovery email or phone"
              required
            />
            <button
              type="button"
              className="button button--outline button--small"
              onClick={async (event) => {
                const form = event.currentTarget.form!;
                const d = new FormData(form);
                const ch = d.get("channel") === "EMAIL" ? "email" : "phone";
                const response = await fetch("/api/auth/otp/send", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    channel: ch,
                    identifier: d.get("value"),
                  }),
                });
                const data = await response.json();
                if (response.ok) setRecoverySent(true);
                else setMessage(data.error);
              }}
            >
              Send verification code
            </button>
            {recoverySent && (
              <>
                <input
                  className="field"
                  name="code"
                  inputMode="numeric"
                  placeholder="Verification code"
                  required
                />
                <button className="button button--small">
                  Verify and save
                </button>
              </>
            )}
          </form>
          <ul className="account-record-list">
            {account.recoveryChannels.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.channel}</strong>
                  <small>{item.value} · verified</small>
                </span>
                <button
                  onClick={() =>
                    void action({
                      action: "recovery.remove",
                      id: item.id,
                    }).catch((error) => setMessage(error.message))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </article>

        <article className="account-panel account-panel--danger account-panel--wide">
          <header>
            <Download />
            <div>
              <p className="eyebrow">Your data</p>
              <h2>Export or delete</h2>
            </div>
          </header>
          <div className="account-data-actions">
            <a
              className="button button--outline button--small"
              href="/api/account?download=1"
              download
            >
              Download JSON export
            </a>
            <button
              className="button button--small"
              onClick={() => {
                if (
                  window.confirm(
                    "Permanently delete this account and associated TCGRec data?",
                  )
                )
                  void action({
                    action: "account.delete",
                    confirmation: "DELETE",
                  })
                    .then(() => {
                      window.location.href = "/";
                    })
                    .catch((error) => setMessage(error.message));
              }}
            >
              <Trash2 /> Delete account
            </button>
          </div>
        </article>
      </div>
      {message && (
        <p className="account-control-message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
