import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { CardSearch } from '@/components/card-search';

const meta: Meta<typeof CardSearch> = {
  title: 'Components/CardSearch',
  component: CardSearch,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Full-featured card search component used on the Add Cards page. Queries the Scryfall API via the internal tRPC router.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof CardSearch>;

export const Default: Story = {
  render: () => {
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [lastPick, setLastPick] = useState<string>('—');

    return (
      <div className="p-6 space-y-4">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span>Selected: <strong className="text-foreground">{selected.size}</strong></span>
          <span>Last pick: <strong className="text-foreground">{lastPick}</strong></span>
        </div>
        <CardSearch
          onCardSelect={(card) => {
            setLastPick(card.name);
            setSelected(prev => {
              const next = new Set(prev);
              if (next.has(card.scryfallId)) next.delete(card.scryfallId);
              else next.add(card.scryfallId);
              return next;
            });
          }}
          selectedCards={selected}
        />
      </div>
    );
  },
};

export const WithExclusions: Story = {
  render: () => {
    const EXCLUDED = new Set(['e3285e6b-3e79-4d7c-bf96-d920f973b122']); // Lightning Bolt
    return (
      <div className="p-6">
        <p className="text-sm text-muted-foreground mb-4">Lightning Bolt is excluded (simulating an already-added card).</p>
        <CardSearch onCardSelect={() => {}} excludeCards={EXCLUDED} />
      </div>
    );
  },
};
