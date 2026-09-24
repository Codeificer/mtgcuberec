import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const meta: Meta<typeof Checkbox> = {
  title: 'UI/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Default: Story = { render: () => <Checkbox /> };
export const Checked: Story = { render: () => <Checkbox defaultChecked /> };
export const Disabled: Story = { render: () => <Checkbox disabled /> };

export const WithLabel: Story = {
  render: () => {
    const [checked, setChecked] = useState(false);
    return (
      <div className="flex items-center gap-2">
        <Checkbox id="cb" checked={checked} onCheckedChange={(v) => setChecked(!!v)} />
        <Label htmlFor="cb">Accept terms and conditions</Label>
      </div>
    );
  },
};

export const Group: Story = {
  render: () => (
    <div className="space-y-2">
      {['Artifacts', 'Creatures', 'Enchantments', 'Instants', 'Lands'].map(t => (
        <div key={t} className="flex items-center gap-2">
          <Checkbox id={t} defaultChecked={t === 'Creatures'} />
          <Label htmlFor={t}>{t}</Label>
        </div>
      ))}
    </div>
  ),
};
