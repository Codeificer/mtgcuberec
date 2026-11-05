import assert from "node:assert/strict";
import test from "node:test";
import {
  accountRiskIpNetwork,
  addressSimilarity,
  addressDistanceKm,
  compareAddresses,
  hashRiskSignal,
  inventorySimilarity,
  nameSimilarity,
  normalizeAddress,
  protectRiskSignalValue,
  revealRiskSignalValue,
  resolveRiskHashSecret,
} from "../src/index";

test("normalizes common US address variations", () => {
  const long = normalizeAddress({
    address1: "123 North Main Street",
    address2: "Apartment #4",
    city: "Indianapolis",
    province: "IN",
    postalCode: "46201",
    countryCode: "US",
  });
  const short = normalizeAddress({
    address1: "123 N. Main St.",
    address2: "Apt 4",
    city: "Indianapolis",
    province: "IN",
    postalCode: "46201",
    countryCode: "US",
  });
  assert.equal(long, short);
  assert.equal(
    addressSimilarity(
      {
        address1: "123 North Main Street",
        city: "Indianapolis",
        postalCode: "46201",
      },
      { address1: "123 N Main St", city: "Indianapolis", postalCode: "46201" },
    ),
    1,
  );
});

test("explains same-area addresses and geocoded distance", () => {
  const moved = compareAddresses(
    {
      address1: "123 North Main Street",
      city: "Indianapolis",
      province: "IN",
      postalCode: "46204",
      latitude: 39.7684,
      longitude: -86.1581,
    },
    {
      address1: "825 West Washington Street",
      city: "Indianapolis",
      province: "IN",
      postalCode: "46204",
      latitude: 39.7652,
      longitude: -86.1724,
    },
  );
  assert.equal(moved.proximity, "SAME_POSTAL_CODE");
  assert.ok(moved.distanceKm !== null && moved.distanceKm < 2);
  assert.equal(
    addressDistanceKm(
      { latitude: 39.7684, longitude: -86.1581 },
      { latitude: null, longitude: null },
    ),
    null,
  );
});

test("matches name spelling and token-order variations", () => {
  assert.ok(nameSimilarity("Joseph A. Hughes", "Hughes, Joseph A") > 0.8);
  assert.ok(nameSimilarity("Joseph Hughes", "Unrelated Person") < 0.4);
});

test("compares sell lists with weighted Jaccard similarity", () => {
  const result = inventorySimilarity(
    [{ identity: "mtg:one:1:nm", quantity: 2 }, { identity: "mtg:one:2:nm" }],
    [
      { identity: "mtg:one:1:nm", quantity: 2 },
      { identity: "mtg:one:2:nm" },
      { identity: "mtg:one:3:nm" },
    ],
  );
  assert.equal(result.sharedItems, 2);
  assert.equal(result.score, 0.75);
});

test("hashes a signal by kind without retaining its raw value", () => {
  const secret = "a-secret-that-is-at-least-thirty-two-characters";
  const one = hashRiskSignal("IP_ADDRESS", "203.0.113.7", secret);
  assert.equal(one, hashRiskSignal("IP_ADDRESS", "203.0.113.7", secret));
  assert.notEqual(one, hashRiskSignal("DEVICE_COOKIE", "203.0.113.7", secret));
  assert.equal(one.includes("203.0.113.7"), false);
});

test("protects exact risk values for authorized investigation", () => {
  const secret = "a-development-secret-that-is-long-enough";
  const protectedValue = protectRiskSignalValue("203.0.113.7", secret);
  assert.notEqual(protectedValue, "203.0.113.7");
  assert.equal(revealRiskSignalValue(protectedValue, secret), "203.0.113.7");
  assert.equal(revealRiskSignalValue(`${protectedValue}bad`, secret), null);
});

test("shares production-safe risk hash secret resolution", () => {
  const configured = "a-secret-that-is-at-least-thirty-two-characters";
  assert.equal(resolveRiskHashSecret(configured, "production"), configured);
  assert.equal(resolveRiskHashSecret("short", "production"), null);
  assert.ok(resolveRiskHashSecret(undefined, "development"));
});

test("derives the same bounded IP networks used by sign-in risk records", () => {
  assert.equal(accountRiskIpNetwork("203.0.113.7"), "203.0.113.0/24");
  assert.equal(
    accountRiskIpNetwork("2001:db8:abcd:1234::7"),
    "2001:db8:abcd:1234::/64",
  );
  assert.equal(accountRiskIpNetwork("not-an-ip"), null);
});
