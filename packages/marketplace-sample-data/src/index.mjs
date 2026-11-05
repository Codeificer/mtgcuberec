const GMAIL_ACCOUNT = "joseph.andrew.hughes@gmail.com";

const SAMPLE_ADDRESSES = Object.freeze([
  [
    {
      address1: "100 Monument Circle",
      city: "Indianapolis",
      region: "IN",
      postalCode: "46204",
      latitude: 39.7685,
      longitude: -86.158,
    },
  ],
  [
    {
      address1: "201 North Meridian Street",
      city: "Indianapolis",
      region: "IN",
      postalCode: "46204",
      latitude: 39.7707,
      longitude: -86.158,
    },
  ],
  [
    {
      address1: "302 Range Line Road",
      city: "Carmel",
      region: "IN",
      postalCode: "46032",
      latitude: 39.9792,
      longitude: -86.1275,
    },
  ],
  [
    {
      address1: "403 Lantern Road",
      city: "Fishers",
      region: "IN",
      postalCode: "46038",
      latitude: 39.9568,
      longitude: -86.0133,
    },
  ],
  [
    {
      address1: "504 Conner Street",
      city: "Noblesville",
      region: "IN",
      postalCode: "46060",
      latitude: 40.0451,
      longitude: -86.0153,
    },
  ],
  [
    {
      address1: "605 Madison Avenue",
      city: "Greenwood",
      region: "IN",
      postalCode: "46142",
      latitude: 39.6137,
      longitude: -86.1067,
    },
  ],
  [
    {
      address1: "706 Rockville Road",
      city: "Avon",
      region: "IN",
      postalCode: "46123",
      latitude: 39.7628,
      longitude: -86.3997,
    },
  ],
  [
    {
      address1: "807 Main Street",
      city: "Plainfield",
      region: "IN",
      postalCode: "46168",
      latitude: 39.7042,
      longitude: -86.3994,
    },
  ],
  [
    {
      address1: "908 Green Street",
      city: "Brownsburg",
      region: "IN",
      postalCode: "46112",
      latitude: 39.8434,
      longitude: -86.3978,
    },
  ],
  [
    {
      address1: "123 N Main St",
      city: "Bloomington",
      region: "IN",
      postalCode: "47404",
      latitude: 39.1672,
      longitude: -86.5333,
    },
  ],
  [
    {
      address1: "123 North Main Street",
      city: "Bloomington",
      region: "IN",
      postalCode: "47404",
      latitude: 39.1672,
      longitude: -86.5333,
    },
    {
      address1: "825 West Kirkwood Avenue",
      city: "Bloomington",
      region: "IN",
      postalCode: "47404",
      latitude: 39.1668,
      longitude: -86.5449,
    },
  ],
]);

export const MARKETPLACE_SAMPLE_SEED_VERSION = "tcgrec-marketplace-samples-v1";

export const MARKETPLACE_SAMPLE_SELLERS = Object.freeze([
  {
    key: "joseph",
    email: GMAIL_ACCOUNT,
    name: "Joseph Hughes",
    accountSlug: "jahughes",
    sellerSlug: "jahughes-cards",
    displayName: "Joseph's Trade Binder",
    bio: "Site Administrator and Head Cube Architect.",
    addresses: SAMPLE_ADDRESSES[0],
  },
  ...Array.from({ length: 10 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      key: `sample-${number}`,
      id: `tcgrec_sample_seller_${number}`,
      email: `joseph.andrew.hughes+tcgrec-seller-${number}@gmail.com`,
      name: `TCGRec Sample Seller ${number}`,
      accountSlug: `tcgrec-sample-seller-${number}`,
      sellerSlug: `sample-card-shop-${number}`,
      displayName: `Sample Card Shop ${number}`,
      bio: "Development-only marketplace account with deterministic sample inventory.",
      addresses: SAMPLE_ADDRESSES[index + 1],
    };
  }),
]);

const SAMPLE_ORDER_STATES = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];
const SAMPLE_PAYOUT_STATES = [
  "PENDING",
  "HELD",
  "READY",
  "PAID",
  "FAILED",
  "REVERSED",
];

export const MARKETPLACE_SAMPLE_ORDERS = Object.freeze(
  MARKETPLACE_SAMPLE_SELLERS.flatMap((seller, sellerIndex) =>
    [0, 1].map((orderIndex) => ({
      key: `${seller.key}-order-${orderIndex + 1}`,
      sellerKey: seller.key,
      buyerKey:
        MARKETPLACE_SAMPLE_SELLERS[
          (sellerIndex + orderIndex + 1) % MARKETPLACE_SAMPLE_SELLERS.length
        ].key,
      inventoryIndex: orderIndex,
      quantity: 1,
      state:
        SAMPLE_ORDER_STATES[
          (sellerIndex * 2 + orderIndex) % SAMPLE_ORDER_STATES.length
        ],
      payoutState:
        SAMPLE_PAYOUT_STATES[
          (sellerIndex * 2 + orderIndex) % SAMPLE_PAYOUT_STATES.length
        ],
    })),
  ),
);

export const MARKETPLACE_SAMPLE_CASES = Object.freeze([
  {
    key: "counterfeit-review",
    orderKey: "joseph-order-1",
    category: "COUNTERFEIT_CONCERN",
    subject: "Printing texture and rosette pattern look unusual",
    message:
      "The card arrived safely, but the surface texture and print pattern do not match my other copies. I would like the printing reviewed before I confirm receipt.",
    status: "OPEN",
    priority: "URGENT",
    assignedTo: null,
    responses: [],
    resolution: null,
    risk: {
      score: 23,
      level: "LOW",
      signals: [
        {
          code: "rapid_case",
          label: "Case was opened shortly after delivery confirmation",
          weight: 8,
          subject: "ORDER",
        },
        {
          code: "counterfeit_category",
          label: "Buyer selected counterfeit concern",
          weight: 15,
          subject: "ORDER",
        },
      ],
      summary:
        "Two order indicators warrant a careful authenticity review. Compare the received printing with the listing photos and catalog details before deciding the case.",
    },
  },
  {
    key: "missing-tracking",
    orderKey: "sample-01-order-1",
    category: "ITEM_NOT_RECEIVED",
    subject: "Tracking has not updated for six days",
    message:
      "The shipment was expected earlier this week, but tracking has shown the same distribution center for six days. Can the seller confirm the carrier status?",
    status: "AWAITING_SELLER",
    priority: "HIGH",
    assignedTo: "sample-support@tcgrec.local",
    responses: [
      {
        authorType: "MODERATOR",
        message:
          "Please provide the latest carrier scan or confirm whether a trace has been opened with USPS.",
      },
    ],
    resolution: null,
    risk: {
      score: 0,
      level: "LOW",
      signals: [],
      summary:
        "No elevated risk indicators were found. The next step is routine carrier and tracking verification.",
    },
  },
  {
    key: "damaged-mailer",
    orderKey: "sample-02-order-1",
    category: "DAMAGED_ITEM",
    subject: "Card arrived bent in a damaged mailer",
    message:
      "The outer envelope was creased and the card has a visible bend through the text box. I uploaded photos and would like to discuss a return or replacement.",
    status: "AWAITING_BUYER",
    priority: "NORMAL",
    assignedTo: "sample-support@tcgrec.local",
    responses: [
      {
        authorType: "SELLER",
        message:
          "I am sorry the package was damaged in transit. I can provide a prepaid return and issue a refund after the card is received.",
      },
      {
        authorType: "MODERATOR",
        message:
          "Buyer, please confirm whether the proposed prepaid return and refund resolves the issue for you.",
      },
    ],
    resolution: null,
    risk: {
      score: 8,
      level: "LOW",
      signals: [
        {
          code: "rapid_case",
          label: "Case was opened shortly after delivery confirmation",
          weight: 8,
          subject: "ORDER",
        },
      ],
      summary:
        "The timing is consistent with a delivery-damage report. Review the supplied photos and return terms before resolving the case.",
    },
  },
  {
    key: "off-platform-payment",
    orderKey: "sample-03-order-1",
    category: "PAYMENT_OR_SCAM_CONCERN",
    subject: "Seller requested payment outside TCGRec",
    message:
      "The seller asked me to cancel and send payment by gift card over a private messaging app. I did not send anything and want this reviewed.",
    status: "UNDER_REVIEW",
    priority: "URGENT",
    assignedTo: "sample-risk@tcgrec.local",
    responses: [
      {
        authorType: "SELLER",
        message:
          "That message did not come from my account. Please review the sign-in and message history before taking action.",
      },
      {
        authorType: "MODERATOR",
        message:
          "The case is under review. Do not send money or communicate outside TCGRec while we verify the available evidence.",
      },
    ],
    resolution: null,
    risk: {
      score: 75,
      level: "HIGH",
      signals: [
        {
          code: "scam_category",
          label: "Participant selected payment or scam concern",
          weight: 15,
          subject: "ORDER",
        },
        {
          code: "off_platform_language",
          label:
            "Case text contains an off-platform payment or contact indicator",
          weight: 25,
          subject: "ORDER",
        },
        {
          code: "buyer_case_rate",
          label:
            "Buyer has opened cases on at least half of marketplace orders",
          weight: 25,
          subject: "BUYER",
        },
        {
          code: "seller_new",
          label: "Seller profile is less than fourteen days old",
          weight: 10,
          subject: "SELLER",
        },
      ],
      summary:
        "Multiple payment and account-history indicators require manual review. Verify message provenance and account activity; the score is advisory and does not establish wrongdoing.",
    },
  },
  {
    key: "condition-refund",
    orderKey: "sample-04-order-1",
    category: "ITEM_NOT_AS_DESCRIBED",
    subject: "Condition differs from the near-mint listing",
    message:
      "The listing described a near-mint card, but the copy has edge whitening and a small crease. I would prefer a partial refund instead of returning it.",
    status: "RESOLVED",
    priority: "NORMAL",
    assignedTo: "sample-support@tcgrec.local",
    responses: [
      {
        authorType: "SELLER",
        message:
          "I agree that the condition missed the listing standard and can offer a partial refund while the buyer keeps the card.",
      },
      {
        authorType: "BUYER",
        message:
          "The proposed partial refund works for me. Thank you for resolving this quickly.",
      },
      {
        authorType: "MODERATOR",
        message:
          "Resolved by participant agreement: the buyer keeps the card and receives the documented partial refund.",
      },
    ],
    resolution:
      "Buyer and seller agreed to a partial refund with no return required.",
    risk: {
      score: 0,
      level: "LOW",
      signals: [],
      summary:
        "No elevated indicators were found. The participant agreement and condition evidence support the recorded resolution.",
    },
  },
  {
    key: "buyer-cancellation",
    orderKey: "sample-05-order-1",
    category: "CANCELLATION",
    subject: "Cancellation requested before fulfillment",
    message:
      "I ordered the wrong printing and asked to cancel before the seller began processing the shipment. Please close the order if it has not shipped.",
    status: "CLOSED",
    priority: "LOW",
    assignedTo: "sample-support@tcgrec.local",
    responses: [
      {
        authorType: "SELLER",
        message:
          "The order had not been packed, so I accepted the cancellation request.",
      },
      {
        authorType: "MODERATOR",
        message:
          "The pre-fulfillment cancellation was accepted and no additional action is required.",
      },
    ],
    resolution:
      "Closed after the seller accepted the buyer's pre-fulfillment cancellation.",
    risk: {
      score: 0,
      level: "LOW",
      signals: [],
      summary:
        "No elevated indicators were found in this routine pre-fulfillment cancellation.",
    },
  },
  {
    key: "refund-delay",
    orderKey: "sample-06-order-1",
    category: "REFUND",
    subject: "Approved refund has not appeared",
    message:
      "The seller said my refund was approved four business days ago, but it is not visible on my account yet. Can support confirm its status?",
    status: "OPEN",
    priority: "NORMAL",
    assignedTo: null,
    responses: [],
    resolution: null,
    risk: {
      score: 0,
      level: "LOW",
      signals: [],
      summary:
        "No elevated indicators were found. Confirm the refund record and expected settlement timing.",
    },
  },
  {
    key: "wrong-printing",
    orderKey: "sample-07-order-1",
    category: "ITEM_NOT_AS_DESCRIBED",
    subject: "Received a different set printing",
    message:
      "The card name is correct, but the delivered copy is from a different set than the exact printing shown on the order. I collect this edition specifically.",
    status: "UNDER_REVIEW",
    priority: "HIGH",
    assignedTo: "sample-support@tcgrec.local",
    responses: [
      {
        authorType: "SELLER",
        message:
          "I may have pulled the wrong copy from inventory. I am checking the remaining stock and can exchange it if the listed printing is still available.",
      },
      {
        authorType: "MODERATOR",
        message:
          "Reviewing the immutable order snapshot against the seller's remaining exact-printing inventory before proposing a resolution.",
      },
    ],
    resolution: null,
    risk: {
      score: 25,
      level: "LOW",
      signals: [
        {
          code: "seller_case_rate",
          label: "Seller has an elevated case rate",
          weight: 25,
          subject: "SELLER",
        },
      ],
      summary:
        "The seller's case rate warrants checking order and inventory history. The exact-printing mismatch still requires evidence-based review.",
    },
  },
]);

const ACH_HANS_RUN = card(
  "84f2c8f5-8e11-4639-b7de-00e4a2cbabee",
  "Ach! Hans, Run!",
  "ach-hans-run",
  "unh",
  "Unhinged",
  "116",
  332,
  "8/4",
  "1673914959",
);

export const MARKETPLACE_SAMPLE_CARDS = Object.freeze([
  card(
    "2189b1cb-94c4-4477-a5ef-17a1ae2c6708",
    "Ancient Tomb",
    "ancient-tomb",
    "plst",
    "The List",
    "TMP-315",
    3899,
    "2/1",
    "1783925190",
  ),
  card(
    "ee40458c-7f3a-4fa6-976f-be1f7a336fdc",
    "Arcane Signet",
    "arcane-signet",
    "cmr",
    "Commander Legends",
    "297",
    149,
    "e/e",
    "1783928764",
  ),
  card(
    "0003aa31-d42e-4972-9fb9-086aefe29a2c",
    "Birds of Paradise",
    "birds-of-paradise",
    "sld",
    "Secret Lair Drop",
    "176",
    1299,
    "0/0",
    "1783926562",
  ),
  card(
    "3e4e6787-af32-44f2-ac56-6f348254aa6d",
    "Brainstorm",
    "brainstorm",
    "ema",
    "Eternal Masters",
    "40",
    119,
    "3/e",
    "1783937620",
  ),
  card(
    "1381c8f1-a292-4bdf-b20c-a5c2a169ee84",
    "Cavern of Souls",
    "cavern-of-souls",
    "avr",
    "Avacyn Restored",
    "226",
    4499,
    "1/3",
    "1783940649",
  ),
  card(
    "86424491-a372-40c4-bfb5-faa2b2d41d4c",
    "Command Tower",
    "command-tower",
    "cmr",
    "Commander Legends",
    "350",
    99,
    "8/6",
    "1783928742",
  ),
  card(
    "ee0d3f5f-7790-4772-bead-5d7114a23e94",
    "Counterspell",
    "counterspell",
    "6ed",
    "Classic Sixth Edition",
    "61",
    199,
    "e/e",
    "1783946202",
  ),
  card(
    "205c4689-8b02-4d40-9274-3c1fcafa8b82",
    "Cyclonic Rift",
    "cyclonic-rift",
    "rtr",
    "Return to Ravnica",
    "35",
    3199,
    "2/0",
    "1783940370",
  ),
  card(
    "3f0e9d0d-e1a3-4e0a-bf39-e9aaf4d36d67",
    "Dark Ritual",
    "dark-ritual",
    "usg",
    "Urza's Saga",
    "127",
    299,
    "3/f",
    "1783946348",
  ),
  card(
    "f3537373-ef54-4578-9d05-6216420ee349",
    "Esper Sentinel",
    "esper-sentinel",
    "mh2",
    "Modern Horizons 2",
    "12",
    2399,
    "f/3",
    "1783926893",
  ),
  card(
    "8809830f-d8e1-4603-9652-0ad8b00234e9",
    "Fabled Passage",
    "fabled-passage",
    "blb",
    "Bloomburrow",
    "252",
    499,
    "8/8",
    "1783910785",
  ),
  card(
    "dd60b291-0a88-4e8e-bef8-76cdfd6c8183",
    "Force of Will",
    "force-of-will",
    "2xm",
    "Double Masters",
    "51",
    5799,
    "d/d",
    "1783930199",
  ),
  card(
    "e768c957-3a1f-42f5-853a-96942f645df5",
    "Lightning Bolt",
    "lightning-bolt",
    "m11",
    "Magic 2011",
    "149",
    249,
    "e/7",
    "1783941805",
  ),
  card(
    "199e047c-823b-4d18-a5e9-6de3e6989858",
    "Llanowar Elves",
    "llanowar-elves",
    "m10",
    "Magic 2010",
    "189",
    149,
    "1/9",
    "1783942361",
  ),
  card(
    "66024e69-ad60-4c9a-a0ca-da138d33ad80",
    "Mox Amber",
    "mox-amber",
    "dom",
    "Dominaria",
    "224",
    2799,
    "6/6",
    "1783934955",
  ),
  card(
    "58e93dff-b774-4765-b7bd-d3957e42ff4a",
    "Mystic Remora",
    "mystic-remora",
    "ice",
    "Ice Age",
    "87",
    899,
    "5/8",
    "1783947511",
  ),
  card(
    "7c024bae-5631-4e20-ac69-df392ac9e109",
    "Orcish Bowmasters",
    "orcish-bowmasters",
    "ltr",
    "The Lord of the Rings: Tales of Middle-earth",
    "103",
    3599,
    "7/c",
    "1783916299",
  ),
  card(
    "bde60409-6b44-43ce-9441-af6020fe6355",
    "Path to Exile",
    "path-to-exile",
    "mma",
    "Modern Masters",
    "25",
    249,
    "b/d",
    "1783940003",
  ),
  card(
    "3394cefd-a3c6-4917-8f46-234e441ecfb6",
    "Rhystic Study",
    "rhystic-study",
    "pcy",
    "Prophecy",
    "45",
    4299,
    "3/3",
    "1783945789",
  ),
  card(
    "d67be074-cdd4-41d9-ac89-0a0456c4e4b2",
    "Sheoldred, the Apocalypse",
    "sheoldred-the-apocalypse",
    "dmu",
    "Dominaria United",
    "107",
    6999,
    "d/6",
    "1783921327",
  ),
  card(
    "7af082fa-86a3-4f7b-966d-2be1f1d0c0bc",
    "Smothering Tithe",
    "smothering-tithe",
    "rna",
    "Ravnica Allegiance",
    "22",
    2899,
    "7/a",
    "1783933717",
  ),
  card(
    "46ca0b66-a000-4483-b916-f5b89e710244",
    "Sol Ring",
    "sol-ring",
    "cmm",
    "Commander Masters",
    "410",
    149,
    "4/6",
    "1783915591",
  ),
  card(
    "b6bafa7b-62a4-477c-b2f5-6b9d26c6cbf4",
    "Swords to Plowshares",
    "swords-to-plowshares",
    "ema",
    "Eternal Masters",
    "32",
    199,
    "b/6",
    "1783937624",
  ),
  card(
    "d5806e68-1054-458e-866d-1f2470f682b2",
    "The One Ring",
    "the-one-ring",
    "ltr",
    "The Lord of the Rings: Tales of Middle-earth",
    "246",
    7999,
    "d/5",
    "1790109529",
  ),
  card(
    "65b7275a-5305-42e6-b5c3-8b88568b4e28",
    "Thoughtseize",
    "thoughtseize",
    "ths",
    "Theros",
    "107",
    1499,
    "6/5",
    "1783939770",
  ),
  card(
    "aac6ecc6-e5d7-40a3-b689-f4ed2d5c78cf",
    "Teferi's Protection",
    "teferis-protection",
    "tle",
    "Avatar: The Last Airbender Eternal",
    "7",
    2499,
    "a/a",
    "1783904860",
  ),
  ACH_HANS_RUN,
]);

const CONDITIONS = ["NEAR_MINT", "LIGHTLY_PLAYED", "MODERATELY_PLAYED"];
const ROTATING_SAMPLE_CARDS = MARKETPLACE_SAMPLE_CARDS.filter(
  (card) => card !== ACH_HANS_RUN,
);

export function inventoryForSampleSeller(sellerIndex) {
  if (
    !Number.isInteger(sellerIndex) ||
    sellerIndex < 0 ||
    sellerIndex >= MARKETPLACE_SAMPLE_SELLERS.length
  ) {
    throw new RangeError(`Unknown sample seller index: ${sellerIndex}`);
  }
  const count = sellerIndex === 0 ? 14 : 9;
  const start =
    sellerIndex === 0
      ? 0
      : (sellerIndex * 2 + 3) % ROTATING_SAMPLE_CARDS.length;
  const inventory = Array.from({ length: count }, (_, cardIndex) => {
    const catalog =
      ROTATING_SAMPLE_CARDS[
        (start + cardIndex * 3) % ROTATING_SAMPLE_CARDS.length
      ];
    const quantity = 2 + ((sellerIndex * 5 + cardIndex * 3) % 7);
    return {
      catalog,
      finish: "NONFOIL",
      language: "en",
      condition: CONDITIONS[(sellerIndex + cardIndex) % CONDITIONS.length],
      quantity,
      unitPriceMinor: Math.max(
        25,
        catalog.samplePriceMinor + (sellerIndex - 5) * 17 + cardIndex * 3,
      ),
    };
  });
  if (sellerIndex < 5) {
    const cardIndex = count - 1;
    inventory[cardIndex] = {
      catalog: ACH_HANS_RUN,
      finish: "NONFOIL",
      language: "en",
      condition: CONDITIONS[(sellerIndex + cardIndex) % CONDITIONS.length],
      quantity: 2 + ((sellerIndex * 5 + cardIndex * 3) % 7),
      unitPriceMinor: Math.max(
        25,
        ACH_HANS_RUN.samplePriceMinor +
          (sellerIndex - 5) * 17 +
          cardIndex * 3,
      ),
    };
  }
  return inventory;
}

function card(
  id,
  cardName,
  cardSlug,
  setCode,
  setName,
  collectorNumber,
  samplePriceMinor,
  imagePath,
  imageVersion,
) {
  return Object.freeze({
    gameSlug: "magic-the-gathering",
    catalogProvider: "scryfall",
    providerPrintingId: id,
    cardName,
    cardSlug,
    setCode,
    setName,
    collectorNumber,
    imageUrl: `https://cards.scryfall.io/normal/front/${imagePath}/${id}.jpg?${imageVersion}`,
    samplePriceMinor,
  });
}
