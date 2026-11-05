import type { Meta, StoryObj } from "@storybook/react";
import { MTGCard, CardTextView, CardViewToggle } from "../src/mtg-card";
import type { ViewMode } from "../src/mtg-card";
import { useState } from "react";

const meta: Meta<typeof MTGCard> = {
  title: "Components/MTGCard",
  component: MTGCard,
  tags: ["autodocs"],
  parameters: {
    nextjs: { appDirectory: true },
    docs: {
      description: {
        component:
          "Renders an MTG card in image, text-frame, or curve view. " +
          "Hover preview is shown automatically when imageUrl is provided.",
      },
    },
  },
  argTypes: {
    viewMode: { control: "radio", options: ["image", "text"] },
    rarity: { control: "select", options: ["common", "uncommon", "rare", "mythic"] },
    showHoverPreview: { control: "boolean" },
  },
};
export default meta;
type Story = StoryObj<typeof MTGCard>;

const LIGHTNING_BOLT = {
  name: "Lightning Bolt",
  imageUrl:
    "https://cards.scryfall.io/normal/front/e/3/e3285e6b-3e79-4d7c-bf96-d920f973b122.jpg",
  manaCost: "{R}",
  type: "Instant",
  colors: ["R"],
  rarity: "common" as const,
  oracleText: "Lightning Bolt deals 3 damage to any target.",
};

const SERRA_ANGEL = {
  name: "Serra Angel",
  imageUrl:
    "https://cards.scryfall.io/normal/front/4/4/44f75e0c-2bb1-4b31-98c5-c6afe3e50923.jpg",
  manaCost: "{3}{W}{W}",
  type: "Creature — Angel",
  colors: ["W"],
  rarity: "uncommon" as const,
  power: "4",
  toughness: "4",
  oracleText: "Flying, vigilance",
};

const BLACK_LOTUS = {
  name: "Black Lotus",
  imageUrl:
    "https://cards.scryfall.io/normal/front/b/d/bd8fa327-dd41-4737-8f19-2cf5eb2a7596.jpg",
  manaCost: "{0}",
  type: "Artifact",
  colors: [],
  rarity: "rare" as const,
  oracleText: "{T}, Sacrifice Black Lotus: Add three mana of any one color.",
};

export const ImageView: Story = { args: { ...LIGHTNING_BOLT, viewMode: "image" } };
export const TextView: Story = { args: { ...LIGHTNING_BOLT, viewMode: "text" } };
export const Creature: Story = { args: { ...SERRA_ANGEL, viewMode: "image" } };
export const Artifact: Story = { args: { ...BLACK_LOTUS, viewMode: "image" } };
export const NoHoverPreview: Story = {
  args: { ...LIGHTNING_BOLT, showHoverPreview: false },
};

export const AllColors: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <MTGCard name="White Card" manaCost="{W}" type="Creature" colors={["W"]} rarity="common" viewMode="text" />
      <MTGCard name="Blue Card" manaCost="{U}" type="Instant" colors={["U"]} rarity="common" viewMode="text" />
      <MTGCard name="Black Card" manaCost="{B}" type="Sorcery" colors={["B"]} rarity="common" viewMode="text" />
      <MTGCard name="Red Card" manaCost="{R}" type="Instant" colors={["R"]} rarity="common" viewMode="text" />
      <MTGCard name="Green Card" manaCost="{G}" type="Creature" colors={["G"]} rarity="common" viewMode="text" />
      <MTGCard name="Gold Card" manaCost="{W}{U}" type="Creature" colors={["W", "U"]} rarity="rare" viewMode="text" />
      <MTGCard name="Artifact" manaCost="{2}" type="Artifact" colors={[]} rarity="uncommon" viewMode="text" />
    </div>
  ),
};

export const ViewToggle: Story = {
  render: () => {
    const [mode, setMode] = useState<ViewMode>("image");
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <CardViewToggle mode={mode} onChange={setMode} />
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <MTGCard {...LIGHTNING_BOLT} viewMode={mode} />
          <MTGCard {...SERRA_ANGEL} viewMode={mode} />
        </div>
      </div>
    );
  },
};

export const CardTextViewStory: Story = {
  name: "CardTextView",
  render: () => <CardTextView {...LIGHTNING_BOLT} />,
};
