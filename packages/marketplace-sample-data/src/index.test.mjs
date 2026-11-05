import assert from "node:assert/strict";
import test from "node:test";

import {
  inventoryForSampleSeller,
  MARKETPLACE_SAMPLE_CARDS,
  MARKETPLACE_SAMPLE_CASES,
  MARKETPLACE_SAMPLE_ORDERS,
  MARKETPLACE_SAMPLE_SELLERS,
} from "./index.mjs";

test("defines Joseph plus ten deterministic Gmail-alias sample sellers", () => {
  assert.equal(MARKETPLACE_SAMPLE_SELLERS.length, 11);
  assert.equal(
    MARKETPLACE_SAMPLE_SELLERS[0].email,
    "joseph.andrew.hughes@gmail.com",
  );
  assert.equal(
    new Set(MARKETPLACE_SAMPLE_SELLERS.map((seller) => seller.email)).size,
    11,
  );
  assert.equal(
    new Set(MARKETPLACE_SAMPLE_SELLERS.map((seller) => seller.sellerSlug)).size,
    11,
  );
  assert.ok(
    MARKETPLACE_SAMPLE_SELLERS.slice(1).every(
      (seller) => seller.id && seller.email.includes("+tcgrec-seller-"),
    ),
  );
  assert.ok(
    MARKETPLACE_SAMPLE_SELLERS.every(
      (seller) => seller.addresses.length > 0 && seller.addresses[0].postalCode,
    ),
  );
  assert.equal(
    MARKETPLACE_SAMPLE_SELLERS[9].addresses[0].address1,
    "123 N Main St",
  );
  assert.equal(
    MARKETPLACE_SAMPLE_SELLERS[10].addresses[0].address1,
    "123 North Main Street",
  );
  assert.equal(MARKETPLACE_SAMPLE_SELLERS[10].addresses.length, 2);
});

test("uses unique exact Scryfall printing identities", () => {
  assert.equal(MARKETPLACE_SAMPLE_CARDS.length, 27);
  assert.equal(
    new Set(MARKETPLACE_SAMPLE_CARDS.map((card) => card.providerPrintingId))
      .size,
    27,
  );
  assert.ok(
    MARKETPLACE_SAMPLE_CARDS.every((card) =>
      card.imageUrl.includes(card.providerPrintingId),
    ),
  );
});

test("builds stable, valid inventory portfolios for every seller", () => {
  const firstPass = MARKETPLACE_SAMPLE_SELLERS.map((_, index) =>
    inventoryForSampleSeller(index),
  );
  const secondPass = MARKETPLACE_SAMPLE_SELLERS.map((_, index) =>
    inventoryForSampleSeller(index),
  );
  assert.deepEqual(firstPass, secondPass);
  assert.equal(firstPass[0].length, 14);
  assert.ok(firstPass.slice(1).every((portfolio) => portfolio.length === 9));
  assert.ok(
    firstPass.flat().every((item) => item.quantity >= 2 && item.quantity <= 8),
  );
  assert.ok(
    firstPass
      .flat()
      .every(
        (item) =>
          Number.isInteger(item.unitPriceMinor) && item.unitPriceMinor > 0,
      ),
  );
  assert.ok(
    firstPass.every(
      (portfolio) =>
        new Set(portfolio.map((item) => item.catalog.providerPrintingId)).size ===
        portfolio.length,
    ),
  );
  assert.equal(
    firstPass.filter((portfolio) =>
      portfolio.some((item) => item.catalog.cardSlug === "ach-hans-run"),
    ).length,
    5,
  );
});

test("defines two non-self-purchase seller orders for every sample account", () => {
  assert.equal(
    MARKETPLACE_SAMPLE_ORDERS.length,
    MARKETPLACE_SAMPLE_SELLERS.length * 2,
  );
  assert.equal(
    new Set(MARKETPLACE_SAMPLE_ORDERS.map((order) => order.key)).size,
    MARKETPLACE_SAMPLE_ORDERS.length,
  );

  for (const seller of MARKETPLACE_SAMPLE_SELLERS) {
    const orders = MARKETPLACE_SAMPLE_ORDERS.filter(
      (order) => order.sellerKey === seller.key,
    );
    assert.equal(orders.length, 2);
    assert.ok(orders.every((order) => order.buyerKey !== seller.key));
    assert.deepEqual(
      orders.map((order) => order.inventoryIndex),
      [0, 1],
    );
  }

  assert.deepEqual(
    new Set(MARKETPLACE_SAMPLE_ORDERS.map((order) => order.state)),
    new Set(["PAID", "PROCESSING", "SHIPPED", "DELIVERED"]),
  );
  assert.deepEqual(
    new Set(MARKETPLACE_SAMPLE_ORDERS.map((order) => order.payoutState)),
    new Set(["PENDING", "HELD", "READY", "PAID", "FAILED", "REVERSED"]),
  );
});

test("defines deterministic customer cases across the review workflow", () => {
  const orderKeys = new Set(
    MARKETPLACE_SAMPLE_ORDERS.map((order) => order.key),
  );
  const allowedStatuses = new Set([
    "OPEN",
    "AWAITING_BUYER",
    "AWAITING_SELLER",
    "UNDER_REVIEW",
    "RESOLVED",
    "CLOSED",
  ]);
  const allowedPriorities = new Set(["LOW", "NORMAL", "HIGH", "URGENT"]);

  assert.equal(MARKETPLACE_SAMPLE_CASES.length, 8);
  assert.equal(
    new Set(MARKETPLACE_SAMPLE_CASES.map((fixture) => fixture.key)).size,
    MARKETPLACE_SAMPLE_CASES.length,
  );
  assert.ok(
    MARKETPLACE_SAMPLE_CASES.every(
      (fixture) =>
        orderKeys.has(fixture.orderKey) &&
        allowedStatuses.has(fixture.status) &&
        allowedPriorities.has(fixture.priority) &&
        fixture.subject.length >= 5 &&
        fixture.message.length >= 20 &&
        fixture.risk.score >= 0 &&
        fixture.risk.score <= 100 &&
        fixture.risk.score ===
          Math.min(
            100,
            fixture.risk.signals.reduce(
              (score, signal) => score + signal.weight,
              0,
            ),
          ),
    ),
  );
  assert.deepEqual(
    new Set(MARKETPLACE_SAMPLE_CASES.map((fixture) => fixture.status)),
    allowedStatuses,
  );
  assert.deepEqual(
    new Set(MARKETPLACE_SAMPLE_CASES.map((fixture) => fixture.priority)),
    allowedPriorities,
  );
  assert.ok(
    MARKETPLACE_SAMPLE_CASES.some((fixture) => fixture.responses.length >= 2),
  );
  assert.ok(
    MARKETPLACE_SAMPLE_CASES.some((fixture) => fixture.risk.level === "HIGH"),
  );
});
