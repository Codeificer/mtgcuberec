import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface HeroStat {
  label: string;
  value: string | number;
  icon: LucideIcon;
}

interface HeroStatsProps {
  stats: HeroStat[];
}

/**
 * HeroStats — a horizontal row of quick statistics for the dashboard hero.
 *
 * Purely presentational: receives an array of stat items and renders them.
 * Colors are driven entirely by the --cr-stat-* CSS tokens so light/dark
 * mode is handled automatically by the token definitions in globals.css.
 */
export function HeroStats({ stats }: HeroStatsProps) {
  if (stats.length === 0) return null;

  return (
    <div
      className="grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-4"
      role="list"
      aria-label="Your statistics"
    >
      {stats.map(({ label, value, icon: Icon }, idx) => (
        <React.Fragment key={label}>
          {/* Subtle divider between stats — hidden on first item */}
          {idx > 0 && (
            <div
              aria-hidden="true"
              className="hidden self-center sm:block"
              style={{
                width: '1px',
                height: '32px',
                backgroundColor: 'var(--cr-border)',
              }}
            />
          )}

          <div
            role="listitem"
            className="flex items-center gap-2.5"
          >
            {/* Icon container */}
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-cr-md"
              style={{
                backgroundColor: 'var(--cr-stat-icon-bg)',
                color: 'var(--cr-stat-icon-color)',
              }}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>

            {/* Number + label */}
            <div>
              <p
                className="text-xl font-bold leading-none"
                style={{ color: 'var(--cr-hero-foreground)' }}
              >
                {value}
              </p>
              <p
                className="mt-0.5 text-xs"
                style={{ color: 'var(--cr-hero-muted)' }}
              >
                {label}
              </p>
            </div>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
