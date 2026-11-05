import type { Meta, StoryObj } from "@storybook/react";
import { PostForm } from "../src/PostForm";

const meta: Meta<typeof PostForm> = {
  title: "Components/PostForm",
  component: PostForm,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Wraps a `<form>` and intercepts submission to POST via fetch, then follows the redirect. " +
          "Prevents Next.js Server Action interception when the form action matches an App Router route.",
      },
    },
    nextjs: { appDirectory: true },
  },
};
export default meta;
type Story = StoryObj<typeof PostForm>;

export const Default: Story = {
  render: () => (
    <PostForm
      action="/api/example"
      style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "320px" }}
    >
      <input
        name="value"
        defaultValue="hello"
        style={{
          background: "#1e293b",
          border: "1px solid #334155",
          color: "#f1f5f9",
          borderRadius: "6px",
          padding: "6px 10px",
          fontSize: "13px",
        }}
      />
      <button
        type="submit"
        style={{
          background: "#7c3aed",
          color: "#fff",
          border: "none",
          borderRadius: "6px",
          padding: "8px 16px",
          cursor: "pointer",
          fontSize: "14px",
        }}
      >
        Submit
      </button>
    </PostForm>
  ),
};

export const WithMultipleFields: Story = {
  name: "Multiple fields",
  render: () => (
    <PostForm
      action="/api/cards/override"
      style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "360px" }}
    >
      <input type="hidden" name="oracle_id" value="abc-123" />
      <textarea
        name="override_json"
        rows={4}
        defaultValue={'{\n  "role": "removal"\n}'}
        style={{
          background: "#1e293b",
          border: "1px solid #334155",
          color: "#f1f5f9",
          borderRadius: "6px",
          padding: "8px 10px",
          fontSize: "13px",
          fontFamily: "monospace",
          resize: "vertical",
        }}
      />
      <input
        name="reason"
        placeholder="Override reason…"
        style={{
          background: "#1e293b",
          border: "1px solid #334155",
          color: "#f1f5f9",
          borderRadius: "6px",
          padding: "6px 10px",
          fontSize: "13px",
        }}
      />
      <button
        type="submit"
        style={{
          background: "#7c3aed",
          color: "#fff",
          border: "none",
          borderRadius: "6px",
          padding: "8px 16px",
          cursor: "pointer",
          fontSize: "14px",
          alignSelf: "flex-start",
        }}
      >
        Save Override
      </button>
    </PostForm>
  ),
};
