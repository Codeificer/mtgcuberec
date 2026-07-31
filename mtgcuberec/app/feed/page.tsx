'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Trophy } from 'lucide-react';
import { CubeGrid } from '@/components/cube-grid';

export default function CommunityFeedPage() {
  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold">Community Feed</h1>
        <p className="text-muted-foreground">
          Discover what&apos;s happening in the cube community
        </p>
      </div>

      <CubeGrid
        showSearch
        showFilters
        showViewToggle
        tabs={[
          { id: 'recent', label: 'Recent', source: 'recent' },
          { id: 'trending', label: 'Popular', source: 'trending' },
          {
            id: 'drafts',
            label: 'Recent Drafts',
            source: 'static',
          },
        ]}
        emptyMessage="No activity yet."
        // The 'drafts' tab has no live source — override by providing a custom
        // slot via emptyAction when that tab is active. Since CubeGrid's
        // static source will be an empty array here, it'll show the empty state
        // with the placeholder content below.
        emptyAction={
          <Card className="w-full">
            <CardContent className="py-12 text-center">
              <Trophy className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <p className="mb-2 text-muted-foreground">Recent draft activity coming soon</p>
              <p className="text-sm text-muted-foreground">
                This will show recent draft sessions from across the community
              </p>
            </CardContent>
          </Card>
        }
      />
    </div>
  );
}
