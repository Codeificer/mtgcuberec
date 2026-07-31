import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { CardDisplayControls, SortSelect } from '@/components/card-display-controls';
import type { CardSize, SortBy, SortDir } from '@/components/card-display-controls';
import { CardViewToggle } from '@/components/mtg-card';
import type { ViewMode } from '@/components/mtg-card';

const meta: Meta = {
  title: 'Components/CardDisplayControls',
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj;

export const FullToolbar: Story = {
  render: () => {
    const [cardSize, setCardSize] = useState<CardSize>('md');
    const [viewMode, setViewMode] = useState<ViewMode>('image');
    return (
      <div className="space-y-3">
        <CardDisplayControls
          cardSize={cardSize}
          onCardSizeChange={setCardSize}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
        <p className="text-sm text-muted-foreground">Size: <strong>{cardSize}</strong> · Mode: <strong>{viewMode}</strong></p>
      </div>
    );
  },
};

export const SortSelectStory: Story = {
  name: 'SortSelect',
  render: () => {
    const [sortBy, setSortBy] = useState<SortBy>('name');
    const [sortDir, setSortDir] = useState<SortDir>('asc');
    return (
      <div className="space-y-2">
        <SortSelect sortBy={sortBy} onSortChange={setSortBy} sortDir={sortDir} onSortDirChange={setSortDir} />
        <p className="text-sm text-muted-foreground">Sorting by <strong>{sortBy}</strong> ({sortDir})</p>
      </div>
    );
  },
};

export const ViewToggleStory: Story = {
  name: 'CardViewToggle',
  render: () => {
    const [mode, setMode] = useState<ViewMode>('image');
    return (
      <div className="space-y-2">
        <CardViewToggle mode={mode} onChange={setMode} />
        <p className="text-sm text-muted-foreground">Mode: <strong>{mode}</strong></p>
      </div>
    );
  },
};
