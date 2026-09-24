import type { Meta, StoryObj } from '@storybook/react';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

const meta: Meta<typeof Textarea> = {
  title: 'UI/Textarea',
  component: Textarea,
  tags: ['autodocs'],
  argTypes: {
    disabled: { control: 'boolean' },
    placeholder: { control: 'text' },
    rows: { control: { type: 'number', min: 1, max: 20 } },
  },
};
export default meta;
type Story = StoryObj<typeof Textarea>;

export const Default: Story = { args: { placeholder: 'Write something…', rows: 4 } };
export const Disabled: Story = { args: { placeholder: 'Disabled', disabled: true } };
export const WithLabel: Story = {
  render: () => (
    <div className="space-y-1 w-80">
      <Label htmlFor="msg">Message</Label>
      <Textarea id="msg" placeholder="Type your message…" rows={4} />
    </div>
  ),
};
