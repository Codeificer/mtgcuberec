import {
  BellRing,
  Clock3,
  Mail,
  MessageSquareText,
  Smartphone,
} from "lucide-react";
import {
  NOTIFICATION_TRIGGERS,
  resolveNotificationPolicy,
  type DeliveryMode,
  type NotificationChannel,
} from "@repo/notifications";
import {
  resetNotificationPolicyAction,
  saveNotificationPolicyAction,
} from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Notifications" };

const MODE_LABELS: Record<DeliveryMode, string> = {
  OFF: "Off",
  IMMEDIATE: "Immediate",
  DAILY: "Daily digest",
};

function ChannelSelect({
  channel,
  value,
  supported,
}: {
  channel: NotificationChannel;
  value: DeliveryMode;
  supported: boolean;
}) {
  const name =
    channel === "IN_APP"
      ? "inAppMode"
      : channel === "EMAIL"
        ? "emailMode"
        : channel === "SMS"
          ? "smsMode"
          : "pushMode";
  const options: DeliveryMode[] =
    channel === "IN_APP" ? ["OFF", "IMMEDIATE"] : ["OFF", "IMMEDIATE", "DAILY"];
  return (
    <label>
      {channel === "IN_APP"
        ? "In app"
        : channel === "EMAIL"
          ? "Email"
          : channel === "SMS"
            ? "Text message"
            : "Push"}
      <select
        name={name}
        defaultValue={supported ? value : "OFF"}
        disabled={!supported}
      >
        {options.map((mode) => (
          <option value={mode} key={mode}>
            {MODE_LABELS[mode]}
          </option>
        ))}
      </select>
      {!supported && <input type="hidden" name={name} value="OFF" />}
    </label>
  );
}

export default async function NotificationsAdminPage() {
  await requireAdmin("/notifications");
  const [storedPolicies, deliveryCounts] = await Promise.all([
    db.notificationTriggerPolicy.findMany(),
    db.notificationDelivery.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const storedByTrigger = new Map(
    storedPolicies.map((policy) => [
      `${policy.site}:${policy.triggerKey}`,
      policy,
    ]),
  );
  const policies = NOTIFICATION_TRIGGERS.map((trigger) => ({
    trigger,
    policy: resolveNotificationPolicy(
      trigger,
      storedByTrigger.get(`${trigger.site}:${trigger.key}`),
    ),
    customized: storedByTrigger.has(`${trigger.site}:${trigger.key}`),
  }));
  const counts = new Map(
    deliveryCounts.map((item) => [item.status, item._count._all]),
  );

  return (
    <>
      <PageHeader
        eyebrow="Communications"
        title="Notification control center"
        description="Choose which registered events create in-app, email, text, or daily digest deliveries. New code-registered triggers appear here automatically."
      />
      <section
        className="metric-grid notification-metrics"
        aria-label="Notification delivery metrics"
      >
        <article className="metric-card">
          <span className="metric-card__icon">
            <BellRing />
          </span>
          <strong>{NOTIFICATION_TRIGGERS.length}</strong>
          <h2>Registered triggers</h2>
          <p>Across both public sites</p>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon">
            <Clock3 />
          </span>
          <strong>{counts.get("PENDING") ?? 0}</strong>
          <h2>Queued</h2>
          <p>Immediate and daily deliveries</p>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon">
            <Mail />
          </span>
          <strong>{counts.get("SENT") ?? 0}</strong>
          <h2>Delivered</h2>
          <p>Completed channel deliveries</p>
        </article>
        <article className="metric-card">
          <span className="metric-card__icon">
            <MessageSquareText />
          </span>
          <strong>{counts.get("FAILED") ?? 0}</strong>
          <h2>Needs review</h2>
          <p>Stopped after bounded retries</p>
        </article>
      </section>
      <section className="panel notification-guide">
        <div>
          <Mail />
          <span>
            <strong>Existing SMTP</strong>
            <small>
              Email uses the shared <code>@repo/email</code> transport and
              current EMAIL_SERVER settings.
            </small>
          </span>
        </div>
        <div>
          <Smartphone />
          <span>
            <strong>Existing text service</strong>
            <small>
              SMS uses the configured Twilio sender and only verified phone
              numbers.
            </small>
          </span>
        </div>
        <div>
          <Clock3 />
          <span>
            <strong>Daily means one digest</strong>
            <small>
              Queued events are grouped by site and recipient at the selected
              UTC hour.
            </small>
          </span>
        </div>
      </section>
      <div className="notification-policy-list">
        {policies.map(({ trigger, policy, customized }) => (
          <section
            className="panel notification-policy"
            key={`${trigger.site}:${trigger.key}`}
          >
            <header>
              <div>
                <p className="eyebrow">
                  {trigger.site === "TCGREC" ? "TCGRec" : "MTGCubeRec"} ·{" "}
                  {trigger.category}
                </p>
                <h2>{trigger.label}</h2>
                <p>{trigger.description}</p>
                <code>{trigger.key}</code>
              </div>
              <span
                className={`status-pill ${policy.enabled ? "status-pill--active" : ""}`}
              >
                {policy.enabled ? "Enabled" : "Disabled"}
              </span>
            </header>
            <form
              action={saveNotificationPolicyAction}
              className="notification-policy__form"
            >
              <input type="hidden" name="site" value={trigger.site} />
              <input type="hidden" name="triggerKey" value={trigger.key} />
              <label className="toggle-row">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={policy.enabled}
                />
                <span>
                  <strong>Allow this trigger</strong>
                  <small>
                    Turning this off prevents new events from creating any
                    delivery.
                  </small>
                </span>
              </label>
              <div className="notification-channel-grid">
                {(["IN_APP", "EMAIL", "SMS", "PUSH"] as const).map(
                  (channel) => (
                    <ChannelSelect
                      channel={channel}
                      value={
                        channel === "IN_APP"
                          ? policy.inAppMode
                          : channel === "EMAIL"
                            ? policy.emailMode
                            : channel === "SMS"
                              ? policy.smsMode
                              : policy.pushMode
                      }
                      supported={trigger.channels.includes(channel)}
                      key={channel}
                    />
                  ),
                )}
                <label>
                  Daily hour (UTC)
                  <input
                    type="number"
                    name="dailyHourUtc"
                    min="0"
                    max="23"
                    defaultValue={policy.dailyHourUtc}
                  />
                  <small>Used only by daily email or text selections.</small>
                </label>
              </div>
              <div className="action-row">
                <button className="button button--small">Save policy</button>
                {customized && <span className="panel__meta">Customized</span>}
              </div>
            </form>
            {customized && (
              <form
                action={resetNotificationPolicyAction}
                className="notification-policy__reset"
              >
                <input type="hidden" name="site" value={trigger.site} />
                <input type="hidden" name="triggerKey" value={trigger.key} />
                <button className="button button--ghost button--small">
                  Restore code defaults
                </button>
              </form>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
