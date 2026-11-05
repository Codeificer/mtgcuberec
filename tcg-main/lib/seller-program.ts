export const sellerProgramMilestones = [
  {
    title: "Verify your account",
    detail: "Create a TCGRec account and confirm the one-time code sent to your email.",
  },
  {
    title: "Open your seller profile",
    detail: "Accept the seller rules and provide your public shop, support, returns, handling, and shipping details.",
  },
  {
    title: "Prepare accurate inventory",
    detail: "Match the exact printing, finish, language, condition, quantity, and any condition notes before pricing a card.",
  },
  {
    title: "Publish and fulfill reliably",
    detail: "Publish only stock you can ship, meet the handling window, add tracking, and respond promptly when a buyer needs help.",
  },
  {
    title: "Complete production readiness",
    detail: "Before real-money launch, complete phone and payout verification and meet the published service standards.",
  },
] as const;

export const cardConditionStandards = [
  {
    code: "NM",
    name: "Near mint",
    detail: "Clean appearance with only minimal handling wear and no material shuffle, edge, surface, or structural damage.",
  },
  {
    code: "LP",
    name: "Lightly played",
    detail: "Minor edge, corner, or surface wear that is visible but does not affect sleeve play or card integrity.",
  },
  {
    code: "MP",
    name: "Moderately played",
    detail: "Noticeable wear, scratching, whitening, or small imperfections while remaining fully identifiable and sleeve playable.",
  },
  {
    code: "HP",
    name: "Heavily played",
    detail: "Major wear or defects, but the card is intact and usable. Describe every significant issue in the listing notes.",
  },
  {
    code: "DMG",
    name: "Damaged",
    detail: "Creases, tears, water damage, ink, peeling, severe warping, or other defects that may affect normal use.",
  },
] as const;

export const packingSupplies = [
  "Penny sleeves",
  "Rigid top loaders or semi-rigid holders",
  "Resealable team bags",
  "Plain envelopes for appropriately protected small orders",
  "Bubble mailers or small boxes for larger orders",
  "Packing material that prevents movement and moisture",
  "Postage and trackable shipping labels",
] as const;

export const fulfillmentChecklist = [
  "Confirm the card name, exact printing, finish, language, condition, and quantity against the order.",
  "Sleeve every card and protect it from bending, movement, and moisture without taping directly to the card or sleeve opening.",
  "Use packaging appropriate to the value, size, and weight of the order.",
  "Ship inside the handling window shown to the buyer and save the acceptance receipt.",
  "Enter the carrier and tracking number in TCGRec as soon as the package is accepted.",
  "Keep buyer details private and use the order-support process for cancellations, returns, missing mail, or disputes.",
] as const;

export const pricingChecklist = [
  "Your acquisition cost or the value you need to recover",
  "The card's exact printing, finish, language, condition, and current demand",
  "Sleeves, rigid protection, mailer, label, and postage",
  "The time required to pick, verify, pack, and support the order",
  "Displayed marketplace and payment-processing fees",
  "The margin you want after every cost",
] as const;
