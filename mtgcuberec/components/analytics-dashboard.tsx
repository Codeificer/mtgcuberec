'use client';

/**
 * components/analytics-dashboard.tsx
 *
 * Reusable analytics panel for cube owners and users.
 * Accepts pre-fetched data in a standard shape so it can be
 * driven by either analytics.getCubePageStats or analytics.getUserPageStats.
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Eye,
  Users,
  MousePointer,
  Clock,
  TrendingUp,
  Globe2,
  Monitor,
  Smartphone,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AnalyticsData {
  stats:
    | {
        pageviews: number;
        visitors: number;
        visits: number;
        bounces: number;
        totaltime: number;
      }
    | null
    | undefined;
  pageviews:
    | {
        pageviews: Array<{ x: string; y: number }>;
        sessions: Array<{ x: string; y: number }>;
      }
    | null
    | undefined;
  referrers: Array<{ x: string; y: number }> | null | undefined;
  devices: Array<{ x: string; y: number }> | null | undefined;
}

export const RANGE_OPTIONS = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

export function RangePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-[140px] text-sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {RANGE_OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function StatPill({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="pb-4 pt-4">
        <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

function BarChart({ data }: { data: Array<{ x: string; y: number }> | null | undefined }) {
  if (!data || data.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No data yet.</p>;
  }
  const max = Math.max(...data.map((d) => d.y), 1);
  return (
    <div className="space-y-1">
      <div className="flex h-24 items-end gap-0.5">
        {data.map((point) => (
          <div
            key={point.x}
            className="min-w-0 flex-1 rounded-t bg-primary/80"
            style={{ height: `${Math.max((point.y / max) * 100, 2)}%` }}
            title={`${point.x}: ${point.y}`}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{data[0]?.x?.slice(0, 10)}</span>
        <span>{data[data.length - 1]?.x?.slice(0, 10)}</span>
      </div>
    </div>
  );
}

function MetricList({ items }: { items: Array<{ x: string; y: number }> | null | undefined }) {
  if (!items || items.length === 0) {
    return <p className="py-2 text-sm text-muted-foreground">No data yet.</p>;
  }
  const max = Math.max(...items.map((i) => i.y), 1);
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.x} className="space-y-0.5">
          <div className="flex items-center justify-between text-sm">
            <span className="max-w-[70%] truncate text-muted-foreground">
              {item.x || '(direct)'}
            </span>
            <span className="font-medium tabular-nums">{item.y.toLocaleString()}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(item.y / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface AnalyticsDashboardProps {
  /** Data fetched by the parent. Pass undefined while loading. */
  data: AnalyticsData | null | undefined;
  isLoading: boolean;
  /** Controlled days value — parent owns the state so it can re-fetch */
  days: string;
  onDaysChange: (v: string) => void;
  /** Optional slot rendered beside the range picker */
  headerSlot?: React.ReactNode;
}

export function AnalyticsDashboard({
  data,
  isLoading,
  days,
  onDaysChange,
  headerSlot,
}: AnalyticsDashboardProps) {
  const fmtTime = (s: number) => {
    if (!s) return '0s';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  const notConfigured = !process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && !isLoading && !data;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div>{headerSlot}</div>
        <RangePicker value={days} onChange={onDaysChange} />
      </div>

      {notConfigured && (
        <Card>
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            Analytics are not configured yet. Set{' '}
            <code className="rounded bg-muted px-1 text-xs">NEXT_PUBLIC_UMAMI_WEBSITE_ID</code> and
            related env vars to enable tracking.
          </CardContent>
        </Card>
      )}

      {/* Stat pills */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : data?.stats ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatPill icon={Eye} label="Page Views" value={data.stats.pageviews.toLocaleString()} />
          <StatPill icon={Users} label="Visitors" value={data.stats.visitors.toLocaleString()} />
          <StatPill icon={MousePointer} label="Visits" value={data.stats.visits.toLocaleString()} />
          <StatPill
            icon={Clock}
            label="Avg. Duration"
            value={fmtTime(Math.round(data.stats.totaltime / Math.max(data.stats.visits, 1)))}
          />
        </div>
      ) : data === null ? null : null}

      {/* Pageviews chart */}
      {data?.stats && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <TrendingUp className="h-4 w-4" /> Pageviews over time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <BarChart data={data.pageviews?.pageviews} />
            )}
          </CardContent>
        </Card>
      )}

      {/* Breakdown cards */}
      {data?.stats && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Globe2 className="h-3.5 w-3.5" /> Referrers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={data.referrers} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Monitor className="h-3.5 w-3.5" />
                <Smartphone className="h-3.5 w-3.5" />
                Devices
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MetricList items={data.devices} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Zero-data hint */}
      {!isLoading && data?.stats && data.stats.pageviews === 0 && (
        <p className="py-2 text-center text-sm text-muted-foreground">
          No visits recorded in this period yet. Check back after some traffic arrives.
        </p>
      )}
    </div>
  );
}
