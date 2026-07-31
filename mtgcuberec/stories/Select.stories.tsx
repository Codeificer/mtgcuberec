import type { Meta, StoryObj } from '@storybook/react';
import { Select, SelectContent, SelectItem, SelectGroup, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';

const meta: Meta<typeof Select> = {
  title: 'UI/Select',
  component: Select,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Select>;

export const Default: Story = {
  render: () => (
    <Select>
      <SelectTrigger className="w-48">
        <SelectValue placeholder="Pick an option…" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="alpha">Alpha</SelectItem>
        <SelectItem value="beta">Beta</SelectItem>
        <SelectItem value="gamma">Gamma</SelectItem>
      </SelectContent>
    </Select>
  ),
};

export const WithGroups: Story = {
  render: () => (
    <Select>
      <SelectTrigger className="w-56">
        <SelectValue placeholder="Select format…" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Powered</SelectLabel>
          <SelectItem value="vintage">Vintage</SelectItem>
          <SelectItem value="legacy">Legacy</SelectItem>
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Unpowered</SelectLabel>
          <SelectItem value="modern">Modern</SelectItem>
          <SelectItem value="pauper">Pauper</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  ),
};
