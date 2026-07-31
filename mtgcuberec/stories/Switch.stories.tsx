import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

const meta: Meta<typeof Switch> = {
  title: 'UI/Switch',
  component: Switch,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Switch>;

export const Default: Story = { render: () => <Switch /> };
export const Checked: Story = { render: () => <Switch defaultChecked /> };
export const Disabled: Story = { render: () => <Switch disabled /> };

export const WithLabel: Story = {
  render: () => {
    const [on, setOn] = useState(false);
    return (
      <div className="flex items-center gap-2">
        <Switch id="sw" checked={on} onCheckedChange={setOn} />
        <Label htmlFor="sw">{on ? 'Enabled' : 'Disabled'}</Label>
      </div>
    );
  },
};
