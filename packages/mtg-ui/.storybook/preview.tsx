import type { Preview } from "@storybook/react";
import React from "react";
import "../src/globals.css";

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    nextjs: { appDirectory: true },
    backgrounds: {
      default: "dark",
      values: [
        { name: "light", value: "#ffffff" },
        { name: "dark",  value: "#0f172a" },
      ],
    },
  },
  decorators: [
    (Story) => (
      <div style={{ fontFamily: "system-ui, sans-serif", padding: "24px" }}>
        <Story />
      </div>
    ),
  ],
};

export default preview;
