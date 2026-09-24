import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-cr-md', className)}
      style={{ backgroundColor: 'var(--cr-surface-hover)' }}
      {...props}
    />
  );
}

export { Skeleton };
