export type HelpSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};
export type HelpArticle = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  updatedAt: string;
  sections: HelpSection[];
};
export type HelpCategory = { slug: string; title: string; description: string };

export const helpCategories: HelpCategory[] = [
  {
    slug: "orders-shipping",
    title: "Orders and shipping",
    description:
      "Checkout groups, delivery estimates, tracking, and order status.",
  },
  {
    slug: "returns-protection",
    title: "Returns and buyer protection",
    description:
      "Cancellation, refund, missing-order, and listing concern workflows.",
  },
  {
    slug: "buying",
    title: "Buying cards",
    description:
      "Conditions, exact printings, seller offers, and sandbox checkout.",
  },
  {
    slug: "selling",
    title: "Selling on TCGRec",
    description:
      "Accurate listings, fulfillment standards, fees, and seller support.",
  },
  {
    slug: "account-privacy",
    title: "Account and privacy",
    description:
      "Passwordless access, browser preferences, and getting support.",
  },
];

export const helpArticles: HelpArticle[] = [
  {
    slug: "shipping-rates-and-destinations",
    category: "orders-shipping",
    title: "Shipping rates and destinations",
    summary:
      "How platform gear and marketplace seller shipping are calculated.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Current destination",
        paragraphs: [
          "TCGRec checkout currently accepts United States shipping addresses only. International shipping, customs, duties, and delivery promises are not offered in the current marketplace sandbox.",
        ],
      },
      {
        heading: "Seller card orders",
        paragraphs: [
          "Each seller defines available tracked services, handling time, base shipping, per-card increments, and any free-shipping threshold. The cart separates sellers into fulfillment groups and recalculates the selected service before an order is accepted.",
        ],
        bullets: [
          "Review each seller group separately.",
          "The displayed total includes that seller’s cards and selected shipping service.",
          "Stock and totals are revalidated at checkout.",
        ],
      },
      {
        heading: "Platform accessories",
        paragraphs: [
          "Sleeves, deck boxes, playmats, and other platform products use the shipping choices returned by the connected store service. Available methods appear only after a valid shipping address is entered.",
        ],
      },
    ],
  },
  {
    slug: "order-status-and-tracking",
    category: "orders-shipping",
    title: "Order status and tracking",
    summary:
      "Where buyers see marketplace orders, tracking, receipt confirmation, feedback, and cases.",
    updatedAt: "2026-10-25",
    sections: [
      {
        heading: "View an order",
        paragraphs: [
          "Sign in and open Your orders to see marketplace order numbers, status, date, shipping amount, and available support actions. Order access is restricted to the buyer account that placed the order.",
        ],
      },
      {
        heading: "Tracking and receipt",
        paragraphs: [
          "Sellers record a carrier and tracking number from their private fulfillment queue. After the order arrives, the buyer can confirm receipt from Your orders. TCGRec does not infer delivery from a carrier estimate.",
        ],
      },
      {
        heading: "Verified seller feedback",
        paragraphs: [
          "After shipment, the buyer who placed the order may publish one 1–5 rating, an item-as-described answer, and a bounded public comment. Confirming receipt marks that seller order delivered. Public seller pages show the feedback without the buyer’s identity.",
        ],
      },
      {
        heading: "Need help?",
        paragraphs: [
          "Open a case from the affected seller order in Your orders. The buyer, seller, and TCGRec support can reply in the same retained conversation, and both participants can see the case status and resolution. Cancellation and refund-review shortcuts remain available for eligible orders.",
        ],
      },
    ],
  },
  {
    slug: "returns-cancellations-and-refunds",
    category: "returns-protection",
    title: "Returns, cancellations, and refunds",
    summary: "The current request workflow and its sandbox limitations.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Before shipment",
        paragraphs: [
          "A buyer may request cancellation from the order page while the order is in an eligible state. A request is not an automatic cancellation: it enters the marketplace review queue and preserves the order history.",
        ],
      },
      {
        heading: "After shipment",
        paragraphs: [
          "Use the refund-review request for an incorrect, damaged, missing, or materially misdescribed order. Keep the card, packaging, and tracking information available while the request is reviewed.",
        ],
        bullets: [
          "Describe the exact card and problem.",
          "Do not mail a return until instructions are provided.",
          "Use the contact form if the order action is unavailable.",
        ],
      },
      {
        heading: "Sandbox notice",
        paragraphs: [
          "Marketplace payment and payouts are currently sandbox-only. No real charge is created, so the current request flow records and tests operational review rather than moving real funds.",
        ],
      },
    ],
  },
  {
    slug: "missing-damaged-or-suspicious-cards",
    category: "returns-protection",
    title: "Missing, damaged, or suspicious cards",
    summary:
      "How to preserve evidence and report an order or public offer concern.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Order concerns",
        paragraphs: [
          "Compare the received card with the order’s printing, set code, collector number, finish, language, condition, and quantity. Preserve the envelope or mailer, internal protection, and tracking label.",
        ],
      },
      {
        heading: "Counterfeit or listing concerns",
        paragraphs: [
          "Public marketplace offers include a Report offer control. Describe the concern without posting private buyer or seller information. Reports enter marketplace moderation and do not automatically remove a listing or determine authenticity.",
        ],
      },
      {
        heading: "Buyer safeguard",
        paragraphs: [
          "TCGRec requires sellers to own and accurately describe authentic cards, revalidates stock at checkout, keeps seller groups separate, and retains moderation and order records. Real-money buyer-protection terms will be published before production payments are enabled.",
        ],
      },
    ],
  },
  {
    slug: "card-condition-guide",
    category: "buying",
    title: "Card condition guide",
    summary: "The condition names used by buyers and marketplace sellers.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Near mint (NM)",
        paragraphs: [
          "Clean appearance with only minimal handling wear and no material shuffle, edge, surface, or structural damage.",
        ],
      },
      {
        heading: "Lightly played (LP)",
        paragraphs: [
          "Minor edge, corner, or surface wear that remains sleeve playable and does not affect card integrity.",
        ],
      },
      {
        heading: "Moderately played (MP)",
        paragraphs: [
          "Noticeable wear, scratching, whitening, or small imperfections while the card remains fully identifiable and sleeve playable.",
        ],
      },
      {
        heading: "Heavily played (HP) and damaged (DMG)",
        paragraphs: [
          "Heavily played cards have major wear but remain intact and usable. Damaged cards may have creases, tears, water damage, ink, peeling, severe warping, or defects affecting normal use. Read condition notes and review listing photos when present.",
        ],
      },
    ],
  },
  {
    slug: "exact-printings-and-seller-offers",
    category: "buying",
    title: "Exact printings and seller offers",
    summary:
      "How card identity, reference prices, and purchasable offers differ.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Three separate identities",
        paragraphs: [
          "A card name is not a purchasable item by itself. Confirm the exact printing (set and collector number), then the sellable variant (finish, language, and condition), and finally the individual seller offer.",
        ],
      },
      {
        heading: "Reference prices",
        paragraphs: [
          "Cached catalog prices are labeled references and are not external seller offers. TCGRec only presents its own internal sellers as purchasable marketplace offers.",
        ],
      },
      {
        heading: "Before adding",
        paragraphs: [
          "Review seller name, card price, starting shipping cost, handling time, rating state, available quantity, condition, and finish. Checkout revalidates the selected offer and total.",
        ],
      },
    ],
  },
  {
    slug: "marketplace-checkout-is-a-sandbox",
    category: "buying",
    title: "Marketplace checkout is a sandbox",
    summary: "What the current checkout does—and does not—do.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Operational testing",
        paragraphs: [
          "The current marketplace checkout creates seller-grouped test orders, reserves test inventory, records fulfillment states, and exercises fee and payout accounting. It does not charge a payment card or create a real seller payout.",
        ],
      },
      {
        heading: "Separate seller groups",
        paragraphs: [
          "Each seller group is checked out separately because stock, shipping service, handling time, and fulfillment ownership belong to that seller. Platform-owned accessories use a separate store checkout.",
        ],
      },
    ],
  },
  {
    slug: "create-an-accurate-card-listing",
    category: "selling",
    title: "Create an accurate card listing",
    summary:
      "Match the printing and describe the physical copy before publishing.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Match the catalog",
        paragraphs: [
          "Search by name, set, collector number, finish, color, type, rarity, rules text, or mana value. Select the exact printing before entering condition, language, quantity, and notes.",
        ],
      },
      {
        heading: "Use photos intentionally",
        paragraphs: [
          "A seller may upload a listing photo or explicitly retain confirmed scan photos. Identification images remain temporary unless the seller opts to use them on the listing.",
        ],
      },
      {
        heading: "Publish only owned stock",
        paragraphs: [
          "Inventory and draft offers are separate. Review price, shipping profile, and available quantity before publishing. Never list counterfeits, undisclosed proxies, stolen cards, or a quantity you cannot fulfill.",
        ],
      },
    ],
  },
  {
    slug: "seller-packing-and-fulfillment",
    category: "selling",
    title: "Seller packing and fulfillment",
    summary:
      "The current tracked-shipping standard and card-protection checklist.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Pick and verify",
        paragraphs: [
          "Match every line against card name, set, collector number, finish, language, condition, and quantity before packing.",
        ],
      },
      {
        heading: "Protect the cards",
        paragraphs: [
          "Sleeve cards and prevent bending, movement, and moisture. Do not tape directly to the card or sleeve opening. Use rigid protection and a mailer appropriate for the value, size, and weight.",
        ],
      },
      {
        heading: "Ship and record",
        paragraphs: [
          "Ship within the displayed handling window and retain acceptance evidence. Your private seller address prefills the label form, and you can override it for one shipment when needed. Replace the future default from Seller settings. From the seller order queue you can compare live rates, buy and print postage without a personal carrier account, or add existing tracking. An optional packing video can remain private evidence or be shared with the buyer.",
        ],
      },
    ],
  },
  {
    slug: "seller-fees-and-payout-readiness",
    category: "selling",
    title: "Seller fees and payout readiness",
    summary:
      "How the sandbox reports fees and what remains before real-money launch.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Displayed fee model",
        paragraphs: [
          "Seller analytics report sandbox sales, configured marketplace fees, proceeds, inventory value, fulfillment, and top cards. Pricing should account for acquisition cost, packaging, postage, handling work, displayed fees, and desired margin.",
        ],
      },
      {
        heading: "No production payouts yet",
        paragraphs: [
          "Current payout references and ledger entries are operational test data. Phone verification, production payment processing, payout onboarding, reconciliation, and final legal terms must be completed before real-money payouts are enabled.",
        ],
      },
    ],
  },
  {
    slug: "passwordless-sign-in",
    category: "account-privacy",
    title: "Passwordless sign-in",
    summary: "How email one-time codes and the shared account session work.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Request a code",
        paragraphs: [
          "Enter your email on the TCGRec sign-in or sign-up page. TCGRec uses the shared MTGCubeRec account service server-to-server, but the browser and callback remain on TCGRec.",
        ],
      },
      {
        heading: "Keep codes private",
        paragraphs: [
          "Never share a one-time code with support or include it in a contact message. Codes expire and should be used only on the page where you requested one.",
        ],
      },
    ],
  },
  {
    slug: "privacy-and-browser-storage",
    category: "account-privacy",
    title: "Privacy and browser storage",
    summary:
      "Control deck drafts, shopping lists, and optional browser categories.",
    updatedAt: "2026-10-23",
    sections: [
      {
        heading: "Functional storage",
        paragraphs: [
          "Deck drafts, the printing-aware shopping list, and selected game context can be stored in your browser. Disabling functional storage removes deck drafts and shopping-list data and prevents new persistence.",
        ],
      },
      {
        heading: "Your controls",
        paragraphs: [
          "Open Privacy and settings to review essential, functional, analytics, and marketing categories. Analytics and marketing providers are not currently loaded.",
        ],
      },
    ],
  },
];

export function getHelpCategory(slug: string) {
  return helpCategories.find((category) => category.slug === slug);
}

export function getHelpArticle(category: string, slug: string) {
  return helpArticles.find(
    (article) => article.category === category && article.slug === slug,
  );
}

export function searchHelpArticles(rawQuery: unknown) {
  const query =
    typeof rawQuery === "string"
      ? rawQuery.trim().slice(0, 100).toLocaleLowerCase()
      : "";
  if (!query) return helpArticles;
  return helpArticles.filter((article) =>
    [
      article.title,
      article.summary,
      ...article.sections.flatMap((section) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
      ]),
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query),
  );
}
