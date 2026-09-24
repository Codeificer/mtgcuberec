import * as React from 'react';

import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[80px] w-full rounded-cr-md border px-3 py-2 text-sm',
          'bg-[var(--cr-input-background)] border-[var(--cr-input-border)] text-[var(--cr-foreground)]',
          'placeholder:text-[var(--cr-input-placeholder)]',
          'focus-visible:outline-none focus-visible:border-[var(--cr-input-focus-border)] focus-visible:ring-2 focus-visible:ring-[var(--cr-primary)] focus-visible:ring-opacity-20',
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
Textarea.displayName = 'Textarea';

export { Textarea };
