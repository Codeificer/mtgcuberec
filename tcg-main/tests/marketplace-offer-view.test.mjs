import assert from "node:assert/strict";
import test from "node:test";
import {
  filterOffersByCondition,
  groupOffersByPrinting,
  sortMarketplaceOffers,
} from "../lib/marketplace-offer-view.ts";

function offer({ id, printingId, condition, price, shipping, setCode }) {
  return {
    id,
    condition,
    unitPriceMinor: price,
    shippingFromMinor: shipping,
    handlingDays: 2,
    seller: { ratingAverage: 4.8 },
    catalog: {
      providerPrintingId: printingId,
      cardName: "Ach! Hans, Run!",
      setCode,
      setName: setCode === "unh" ? "Unhinged" : "Mystery Booster 2",
      collectorNumber: setCode === "unh" ? "116" : "42",
    },
  };
}

const offers = [
  offer({
    id: "near-mint-unhinged",
    printingId: "printing-a",
    condition: "NEAR_MINT",
    price: 450,
    shipping: 99,
    setCode: "unh",
  }),
  offer({
    id: "played-unhinged",
    printingId: "printing-a",
    condition: "LIGHTLY_PLAYED",
    price: 325,
    shipping: 99,
    setCode: "unh",
  }),
  offer({
    id: "near-mint-mystery",
    printingId: "printing-b",
    condition: "NEAR_MINT",
    price: 400,
    shipping: 75,
    setCode: "mb2",
  }),
];

test("filters live offers by condition without dropping other printings", () => {
  const filtered = filterOffersByCondition(offers, "NEAR_MINT");
  assert.deepEqual(
    filtered.map((item) => item.id),
    ["near-mint-unhinged", "near-mint-mystery"],
  );
});

test("groups all-printing results by durable printing id", () => {
  const groups = groupOffersByPrinting(offers);
  assert.deepEqual(
    groups.map((group) => [group.printingId, group.offers.length]),
    [
      ["printing-a", 2],
      ["printing-b", 1],
    ],
  );
});

test("sorts filtered offers by estimated landed price", () => {
  const sorted = sortMarketplaceOffers(offers, "landed");
  assert.deepEqual(
    sorted.map((item) => item.id),
    ["played-unhinged", "near-mint-mystery", "near-mint-unhinged"],
  );
});
