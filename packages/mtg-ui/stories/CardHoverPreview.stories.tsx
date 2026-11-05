import type { Meta, StoryObj } from "@storybook/react";
import { CardHoverPreview } from "../src/CardHoverPreview";

const meta: Meta<typeof CardHoverPreview> = {
  title: "Components/CardHoverPreview",
  component: CardHoverPreview,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Wraps any card name with a hover trigger that shows a floating card-image preview " +
          "fetched from Scryfall by name. Works without a pre-resolved image URL.",
      },
    },
  },
  argTypes: {
    name: { control: "text" },
    href: { control: "text" },
  },
};
export default meta;
type Story = StoryObj<typeof CardHoverPreview>;

export const Default: Story = {
  args: { name: "Lightning Bolt" },
  parameters: { docs: { description: { story: "Plain span trigger — hover to see the preview." } } },
};

export const AsLink: Story = {
  args: { name: "Black Lotus", href: "#" },
  parameters: { docs: { description: { story: "Renders an <a> when href is provided." } } },
};

export const WithCustomStyle: Story = {
  args: {
    name: "Serra Angel",
    href: "#",
    style: { color: "#7c3aed", fontWeight: "bold", textDecoration: "none" },
  },
};

export const WithClassName: Story = {
  name: "With Tailwind className",
  args: {
    name: "Counterspell",
    className:
      "block cursor-default rounded px-1 py-0.5 text-sm font-medium text-blue-400 hover:bg-blue-900/30",
  },
};

export const MultipleCards: Story = {
  name: "Multiple cards in a list",
  render: () => (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
      {["Lightning Bolt", "Counterspell", "Serra Angel", "Black Lotus", "Sol Ring"].map((name) => (
        <li key={name}>
          <CardHoverPreview
            name={name}
            href="#"
            style={{ color: "#94a3b8", textDecoration: "none", fontSize: "14px" }}
          />
        </li>
      ))}
    </ul>
  ),
};
