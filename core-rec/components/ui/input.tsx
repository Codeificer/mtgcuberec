import * as React from 'react';

import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-cr-md border px-3 py-2 text-sm',
          'bg-[var(--cr-input-background)] border-[var(--cr-input-border)] text-[var(--cr-foreground)]',
          'placeholder:text-[var(--cr-input-placeholder)]',
          'focus-visible:outline-none focus-visible:border-[var(--cr-input-focus-border)] focus-visible:ring-2 focus-visible:ring-[var(--cr-primary)] focus-visible:ring-opacity-20',
          'file:border-0 file:bg-transparent file:text-sm file:font-medium',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'transition-colors',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
