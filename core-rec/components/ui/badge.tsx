import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-cr-xs border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--cr-focus-ring)] focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-[var(--cr-badge-border)] bg-[var(--cr-badge-background)] text-[var(--cr-badge-foreground)]',
        secondary:
          'border-[var(--cr-border)] bg-[var(--cr-surface-hover)] text-[var(--cr-foreground-secondary)]',
        destructive:
          'border-transparent bg-[var(--cr-danger)] text-white',
        outline:
          'border-[var(--cr-border-strong)] bg-transparent text-[var(--cr-foreground-secondary)]',
        success:
          'border-transparent bg-[color-mix(in_srgb,var(--cr-success)_15%,transparent)] text-[var(--cr-success)]',
        warning:
          'border-transparent bg-[color-mix(in_srgb,var(--cr-warning)_15%,transparent)] text-[var(--cr-warning)]',
        // Legacy variants kept for backward compat
        white: 'border-transparent bg-white text-black hover:bg-white/80',
        blue: 'border-transparent bg-blue-500 text-white',
        black: 'border-transparent bg-black text-white',
        red: 'border-transparent bg-red-600 text-white',
        green: 'border-transparent bg-green-600 text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
