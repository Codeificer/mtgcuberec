import type { Meta, StoryObj } from "@storybook/react";
import { PostButton } from "../src/PostForm";

const meta: Meta<typeof PostButton> = {
  title: "Components/PostButton",
  component: PostButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A button that POSTs to a Next.js Route Handler via fetch and follows the redirect. " +
          "Use instead of a native `<form action>` to avoid Next.js 14 Server Action interception.",
      },
    },
    nextjs: { appDirectory: true },
  },
};
export default meta;
type Story = StoryObj<typeof PostButton>;

export const Default: Story = {
  args: {
    action: "/api/example",
    children: "Trigger Action",
    style: {
      background: "#7c3aed",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      padding: "8px 16px",
      cursor: "pointer",
      fontSize: "14px",
    },
  },
};

export const WithFields: Story = {
  name: "With pre-filled fields",
  args: {
    action: "/api/sets/sync",
    fields: { set_code: "MH3", force: "true" },
    children: "Sync MH3",
    style: {
      background: "#1e293b",
      color: "#94a3b8",
      border: "1px solid #334155",
      borderRadius: "6px",
      padding: "6px 12px",
      cursor: "pointer",
      fontSize: "13px",
    },
  },
};
