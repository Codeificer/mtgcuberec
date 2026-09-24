'use client';

import { useTheme } from 'next-themes';
import { Sun, Moon, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const themes = [
  { value: 'light',  label: 'Light',  Icon: Sun },
  { value: 'dark',   label: 'Dark',   Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] as const;

interface ThemeSwitcherProps {
  /** 'icon' renders a single ghost icon button with a dropdown.
   *  'segmented' renders three inline buttons (for settings pages). */
  variant?: 'icon' | 'segmented';
  className?: string;
}

/**
 * ThemeSwitcher — supports light / dark / system.
 * Respects prefers-color-scheme via next-themes.
 * The active theme is persisted in localStorage automatically by next-themes.
 */
export function ThemeSwitcher({ variant = 'icon', className }: ThemeSwitcherProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();

  if (variant === 'segmented') {
    return (
      <div
        className={cn(
          'inline-flex rounded-cr-md border border-cr-border overflow-hidden',
          className
        )}
        role="group"
        aria-label="Choose theme"
      >
        {themes.map(({ value, label, Icon }) => (
          <button
            key={value}
            onClick={() => setTheme(value)}
            aria-pressed={theme === value}
            aria-label={label}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-cr-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cr-focus-ring)] focus-visible:ring-offset-1',
              theme === value
                ? 'bg-cr-primary-subtle text-cr-primary'
                : 'text-cr-foreground-muted hover:text-cr-foreground hover:bg-cr-surface-hover'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    );
  }

  // ── icon variant ──
  const CurrentIcon = resolvedTheme === 'dark' ? Moon : Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-9 w-9', className)}
          aria-label="Switch theme"
        >
          <CurrentIcon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {themes.map(({ value, label, Icon }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => setTheme(value)}
            className={cn(
              'flex cursor-pointer items-center gap-2',
              theme === value && 'text-primary font-medium'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
