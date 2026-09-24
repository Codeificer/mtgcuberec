import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Slider } from '@/components/ui/slider';

const meta: Meta<typeof Slider> = {
  title: 'UI/Slider',
  component: Slider,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Slider>;

export const Default: Story = {
  render: () => {
    const [val, setVal] = useState([40]);
    return (
      <div className="w-72 space-y-2">
        <Slider value={val} onValueChange={setVal} min={0} max={100} step={1} />
        <p className="text-sm text-muted-foreground">Value: {val[0]}</p>
      </div>
    );
  },
};

export const Range: Story = {
  render: () => {
    const [val, setVal] = useState([20, 80]);
    return (
      <div className="w-72 space-y-2">
        <Slider value={val} onValueChange={setVal} min={0} max={100} step={1} />
        <p className="text-sm text-muted-foreground">Range: {val[0]} – {val[1]}</p>
      </div>
    );
  },
};

export const Disabled: Story = {
  render: () => <Slider defaultValue={[50]} disabled className="w-72" />,
};
