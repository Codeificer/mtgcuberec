import type { Meta, StoryObj } from '@storybook/react';
import { CubeCard } from '@/components/cube-card';

const meta: Meta<typeof CubeCard> = {
  title: 'Components/CubeCard',
  component: CubeCard,
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'radio', options: ['expanded', 'condensed'] },
  },
};
export default meta;
type Story = StoryObj<typeof CubeCard>;

const CUBE_WITH_DESC = {
  id: 'mock-1',
  slug: null,
  name: 'The Vintage Cube',
  description:
    'A powerful cube featuring the best cards Magic has to offer, from Black Lotus to Jace, the Mind Sculptor.',
  coverImage: null,
  format: 'Vintage',
  powerLevel: 'Powered',
  size: 540,
  owner: { id: 'owner-1', name: 'Alice Cube', slug: 'alice-cube' },
  _count: { favorites: 42, cards: 540 },
};

const CUBE_NO_DESC = {
  id: 'mock-2',
  slug: null,
  name: 'Budget Legacy Cube',
  description: null,
  coverImage: null,
  format: 'Legacy',
  powerLevel: 'Unpowered',
  size: 360,
  owner: { id: 'owner-2', name: 'Card Builder', slug: 'card-builder' },
  _count: { favorites: 7, cards: 360 },
};

export const Expanded: Story = {
  args: { cube: CUBE_WITH_DESC, variant: 'expanded' },
};

export const ExpandedNoDescription: Story = {
  args: { cube: CUBE_NO_DESC, variant: 'expanded' },
};

export const Condensed: Story = {
  args: { cube: CUBE_WITH_DESC, variant: 'condensed' },
};

export const CondensedGrid: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-3 gap-4">
      <CubeCard cube={CUBE_WITH_DESC} variant="condensed" />
      <CubeCard cube={CUBE_NO_DESC} variant="condensed" />
      <CubeCard
        cube={{
          ...CUBE_WITH_DESC,
          id: 'mock-3',
          name: 'Powered Cube',
          format: 'Modern',
          powerLevel: 'Powered',
          size: 450,
        }}
        variant="condensed"
      />
    </div>
  ),
};

export const ExpandedGrid: Story = {
  render: () => (
    <div className="grid max-w-2xl grid-cols-2 gap-4">
      <CubeCard cube={CUBE_WITH_DESC} variant="expanded" />
      <CubeCard cube={CUBE_NO_DESC} variant="expanded" />
    </div>
  ),
};
