import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { MarkdownEditor, MarkdownPreview, MarkdownContent } from '@/components/markdown-editor';

const meta: Meta = {
  title: 'Components/MarkdownEditor',
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj;

const SAMPLE = `## Hello Storybook

This is a **Markdown editor** with *live preview*.

- Item one
- Item two
- Item three

> Blockquote example

\`\`\`ts
const x: string = 'hello';
\`\`\`
`;

export const Editor: Story = {
  render: () => {
    const [md, setMd] = useState(SAMPLE);
    return <MarkdownEditor value={md} onChange={setMd} height={350} preview="live" />;
  },
};

export const EditOnly: Story = {
  render: () => {
    const [md, setMd] = useState(SAMPLE);
    return <MarkdownEditor value={md} onChange={setMd} height={300} preview="edit" />;
  },
};

export const Preview: Story = {
  render: () => <MarkdownPreview value={SAMPLE} />,
};

export const Content: Story = {
  render: () => <MarkdownContent value={SAMPLE} />,
};
