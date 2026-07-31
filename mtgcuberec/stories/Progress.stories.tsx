import type { Meta, StoryObj } from '@storybook/react';
import { Progress } from '@/components/ui/progress';

const meta: Meta<typeof Progress> = {
  title: 'UI/Progress',
  component: Progress,
  tags: ['autodocs'],
  argTypes: { value: { control: { type: 'range', min: 0, max: 100, step: 1 } } },
};
export default meta;
type Story = StoryObj<typeof Progress>;

export const Default: Story = { render: () => <Progress value={60} className="w-72" /> };
export const Empty: Story = { render: () => <Progress value={0} className="w-72" /> };
export const Full: Story = { render: () => <Progress value={100} className="w-72" /> };
export const Controlled: Story = {
  args: { value: 45, className: 'w-72' },
};
