import assert from "node:assert/strict";
import test from "node:test";
import {
  defineNotificationTrigger,
  nextDailyDelivery,
  notificationPolicyFromForm,
  planNotificationDeliveries,
  renderDailyDigest,
  resolveNotificationPolicy,
} from "../src/index";
import { NOTIFICATION_TRIGGERS } from "../src/triggers";

test("ships unique, valid trigger identities for both sites", () => {
  const identities = NOTIFICATION_TRIGGERS.map(
    (trigger) => `${trigger.site}:${trigger.key}`,
  );
  assert.equal(new Set(identities).size, identities.length);
  assert.deepEqual(
    new Set(NOTIFICATION_TRIGGERS.map((trigger) => trigger.site)),
    new Set(["MTGCUBEREC", "TCGREC"]),
  );
});

test("new registry triggers resolve without a persisted policy", () => {
  const trigger = defineNotificationTrigger({
    site: "TCGREC",
    key: "test.new-trigger",
    label: "New trigger",
    description: "Appears from code without a database seed.",
    category: "Test",
    channels: ["IN_APP", "EMAIL"],
    defaults: { IN_APP: "IMMEDIATE", EMAIL: "DAILY" },
  });
  const policy = resolveNotificationPolicy(trigger);
  assert.equal(policy.inAppMode, "IMMEDIATE");
  assert.equal(policy.emailMode, "DAILY");
});

test("plans immediate and next-day digest deliveries", () => {
  const trigger = NOTIFICATION_TRIGGERS.find(
    (item) => item.key === "cube.favorited",
  )!;
  const now = new Date("2026-10-23T14:30:00.000Z");
  const deliveries = planNotificationDeliveries(
    resolveNotificationPolicy(trigger, { dailyHourUtc: 13 }),
    now,
  );
  assert.deepEqual(
    deliveries.map(({ channel, mode }) => [channel, mode]),
    [
      ["IN_APP", "IMMEDIATE"],
      ["EMAIL", "DAILY"],
    ],
  );
  assert.equal(
    deliveries[1]?.scheduledAt.toISOString(),
    "2026-10-24T13:00:00.000Z",
  );
  assert.equal(
    nextDailyDelivery(new Date("2026-10-23T12:30:00.000Z"), 13).toISOString(),
    "2026-10-23T13:00:00.000Z",
  );
});

test("validates admin policy form values", () => {
  assert.deepEqual(
    notificationPolicyFromForm({
      site: "TCGREC",
      triggerKey: "marketplace.order-shipped",
      enabled: "on",
      inAppMode: "IMMEDIATE",
      emailMode: "DAILY",
      smsMode: "OFF",
      pushMode: "IMMEDIATE",
      dailyHourUtc: "15",
    }),
    {
      site: "TCGREC",
      triggerKey: "marketplace.order-shipped",
      enabled: true,
      inAppMode: "IMMEDIATE",
      emailMode: "DAILY",
      smsMode: "OFF",
      pushMode: "IMMEDIATE",
      dailyHourUtc: 15,
    },
  );
  assert.throws(() =>
    notificationPolicyFromForm({
      site: "TCGREC",
      triggerKey: "bad",
      inAppMode: "DAILY",
      emailMode: "OFF",
      smsMode: "OFF",
      dailyHourUtc: "12",
    }),
  );
});

test("renders bounded daily summaries for email and SMS", () => {
  const digest = renderDailyDigest("TCGRec", [
    {
      title: "Order shipped",
      body: "Tracking is available.",
      link: "/orders/1",
    },
    { title: "Offer sold", body: "Pack the order." },
  ]);
  assert.match(digest.subject, /daily update \(2\)/);
  assert.match(digest.text, /Tracking is available/);
  assert.ok(digest.sms.length <= 480);
});
