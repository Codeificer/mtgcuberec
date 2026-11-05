import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import {
  CardDisplayControls,
  SortSelect,
  sortCards,
  type CardSize,
  type SortBy,
  type SortDir,
} from "../src/card-display-controls";
import type { ViewMode } from "../src/mtg-card";

const meta: Meta<typeof CardDisplayControls> = {
  title: "Components/CardDisplayControls",
  component: CardDisplayControls,
  tags: ["autodocs"],
  parameters: {
    nextjs: { appDirectory: true },
    docs: {
      description: {
        component:
          "Toolbar row for controlling card grid size and image/text view mode. " +
          "Accepts an optional left slot (`children`) for group-by buttons or other controls.",
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof CardDisplayControls>;

// ── Interactive wrapper ────────────────────────────────────────────────────

function ControlsDemo({ initialSize = "md" }: { initialSize?: CardSize }) {
  const [size, setSize] = useState<CardSize>(initialSize);
  const [mode, setMode] = useState<ViewMode>("image");
  return (
    <div className="p-4 space-y-2">
      <CardDisplayControls
        cardSize={size}
        onCardSizeChange={setSize}
        viewMode={mode}
        onViewModeChange={setMode}
      />
      <p className="text-xs text-muted-foreground">
        size: <strong>{size}</strong> · view: <strong>{mode}</strong>
      </p>
    </div>
  );
}

export const Default: Story = {
  render: () => <ControlsDemo />,
};

export const SmallDefault: Story = {
  render: () => <ControlsDemo initialSize="sm" />,
};

export const LargeDefault: Story = {
  render: () => <ControlsDemo initialSize="lg" />,
};

// ── With children slot ─────────────────────────────────────────────────────

function WithChildrenDemo() {
  const [size, setSize] = useState<CardSize>("md");
  const [mode, setMode] = useState<ViewMode>("image");
  const [group, setGroup] = useState<"color" | "type">("color");
  return (
    <div className="p-4 space-y-2">
      <CardDisplayControls
        cardSize={size}
        onCardSizeChange={setSize}
        viewMode={mode}
        onViewModeChange={setMode}
      >
        {(["color", "type"] as const).map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`text-xs px-2 py-1 rounded border ${
              group === g
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-muted-foreground"
            }`}
          >
            {g === "color" ? "By Color" : "By Type"}
          </button>
        ))}
      </CardDisplayControls>
      <p className="text-xs text-muted-foreground">
        group: <strong>{group}</strong> · size: <strong>{size}</strong> · view:{" "}
        <strong>{mode}</strong>
      </p>
    </div>
  );
}

export const WithChildren: Story = {
  render: () => <WithChildrenDemo />,
  parameters: {
    docs: {
      description: { story: "Left slot populated with group-by toggle buttons." },
    },
  },
};

// ── SortSelect ─────────────────────────────────────────────────────────────

function SortDemo() {
  const [sortBy, setSortBy] = useState<SortBy>("cmc");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  return (
    <div className="p-4 space-y-2">
      <SortSelect
        sortBy={sortBy}
        onSortChange={setSortBy}
        sortDir={sortDir}
        onSortDirChange={setSortDir}
      />
      <p className="text-xs text-muted-foreground">
        sort: <strong>{sortBy}</strong> · dir: <strong>{sortDir}</strong>
      </p>
    </div>
  );
}

export const Sort: Story = {
  render: () => <SortDemo />,
  parameters: {
    docs: {
      description: { story: "Standalone SortSelect with direction toggle." },
    },
  },
};

// ── sortCards utility ──────────────────────────────────────────────────────

const SAMPLE_CARDS = [
  { name: "Lightning Bolt",  cmc: 1, colors: ["R"], rarity: "common",   type: "Instant" },
  { name: "Serra Angel",     cmc: 5, colors: ["W"], rarity: "uncommon", type: "Creature" },
  { name: "Counterspell",    cmc: 2, colors: ["U"], rarity: "uncommon", type: "Instant" },
  { name: "Dark Ritual",     cmc: 1, colors: ["B"], rarity: "common",   type: "Instant" },
  { name: "Llanowar Elves",  cmc: 1, colors: ["G"], rarity: "common",   type: "Creature" },
  { name: "Sol Ring",        cmc: 1, colors: [],    rarity: "uncommon", type: "Artifact" },
  { name: "Nicol Bolas",     cmc: 8, colors: ["U","B","R"], rarity: "rare", type: "Creature" },
];

function SortCardsDemo() {
  const [sortBy, setSortBy] = useState<SortBy>("cmc");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const sorted = sortCards(SAMPLE_CARDS, sortBy, sortDir);
  return (
    <div className="p-4 space-y-3">
      <SortSelect
        sortBy={sortBy}
        onSortChange={setSortBy}
        sortDir={sortDir}
        onSortDirChange={setSortDir}
      />
      <ol className="text-sm space-y-0.5">
        {sorted.map((c, i) => (
          <li key={c.name} className="flex gap-2 text-muted-foreground">
            <span className="w-4 text-right text-xs">{i + 1}.</span>
            <span className="font-medium text-foreground">{c.name}</span>
            <span className="text-xs">cmc:{c.cmc} · {c.rarity} · {c.type}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export const SortCardsUtility: Story = {
  render: () => <SortCardsDemo />,
  parameters: {
    docs: {
      description: {
        story:
          "Live demo of the `sortCards` utility — change sort field and direction to see the order update.",
      },
    },
  },
};
