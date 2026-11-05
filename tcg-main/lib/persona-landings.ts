export type PersonaLanding = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  proof: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  features: Array<{ title: string; description: string }>;
  steps: Array<{ title: string; description: string }>;
  note: string;
};

export const PERSONA_LANDINGS: PersonaLanding[] = [
  {
    slug: "collectors",
    eyebrow: "For collectors",
    title: "Know the printing. Keep the plan.",
    description:
      "Search exact Magic printings, compare current internal offers, and build a private shopping list without losing set, finish, or condition context.",
    proof:
      "Catalog-backed identity · private browser list · internal TCGRec offers",
    primaryCta: {
      label: "Explore Magic cards",
      href: "/magic-the-gathering/cards",
    },
    secondaryCta: { label: "Open a shopping list", href: "/shopping-list" },
    features: [
      {
        title: "Exact printing identity",
        description:
          "Keep set code, collector number, finish, and card imagery attached to every selection.",
      },
      {
        title: "Reference prices, labeled",
        description:
          "Catalog reference prices stay distinct from purchasable offers so the source is always clear.",
      },
      {
        title: "A list that respects privacy",
        description:
          "Your working shopping list stays in the browser and follows your functional-storage choice.",
      },
    ],
    steps: [
      {
        title: "Find",
        description: "Search by name or use advanced Magic filters.",
      },
      {
        title: "Choose",
        description: "Open the exact printing that matches your collection.",
      },
      {
        title: "Plan",
        description:
          "Add quantities and preferences before reviewing available offers.",
      },
    ],
    note: "TCGRec does not claim a cloud collection valuation or external-market price feed on this page.",
  },
  {
    slug: "deck-builders",
    eyebrow: "For deck builders",
    title: "From pasted list to a clearer next move.",
    description:
      "Bring a deck list, keep zones and quantities intact, and explore role-aware recommendations without starting from a blank canvas.",
    proof:
      "Common list formats · local autosave choice · transparent recommendation preview",
    primaryCta: { label: "Build a deck", href: "/deck-builder" },
    secondaryCta: {
      label: "Preview recommendations",
      href: "/recommendations",
    },
    features: [
      {
        title: "Import the list you already have",
        description:
          "Paste text or use supported Arena, MTGO, XMage, Forge, and CubeCobra-style files.",
      },
      {
        title: "Keep the useful structure",
        description:
          "Quantities and sideboards survive parsing so the workspace starts with your real plan.",
      },
      {
        title: "Recommendations explain themselves",
        description:
          "Suggestions show the role they address instead of presenting an unexplained card pile.",
      },
    ],
    steps: [
      {
        title: "Import",
        description: "Paste a list or choose a supported deck file.",
      },
      {
        title: "Shape",
        description: "Edit quantities, zones, and the goal for the deck.",
      },
      {
        title: "Explore",
        description:
          "Review suggestions and resolve exact cards before buying.",
      },
    ],
    note: "Deck drafts are browser-local when functional storage is enabled; this page does not promise cloud deck publishing.",
  },
];

export function getPersonaLanding(slug: string) {
  return PERSONA_LANDINGS.find((landing) => landing.slug === slug) ?? null;
}
