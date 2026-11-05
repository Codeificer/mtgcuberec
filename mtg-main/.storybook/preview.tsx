import type { Preview } from '@storybook/react';
import React from 'react';
import { SessionProvider } from 'next-auth/react';

import { ImportJobProvider } from '@/lib/import-job-context';
import { TRPCProvider } from '@/lib/trpc/client';

import '../app/globals.css';

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    nextjs: { appDirectory: true },
    backgrounds: {
      default: 'light',
      values: [
        { name: 'light', value: 'hsl(0 0% 100%)' },
        { name: 'dark', value: 'hsl(222.2 84% 4.9%)' },
      ],
    },
  },
  decorators: [
    (Story, context) => {
      const isDark = context.globals.backgrounds?.value === 'hsl(222.2 84% 4.9%)';
      return (
        <SessionProvider session={null}>
          <TRPCProvider>
            <ImportJobProvider>
              <div className={isDark ? 'dark' : ''}>
                <div className="min-h-screen bg-background p-6 text-foreground">
                  <Story />
                </div>
              </div>
            </ImportJobProvider>
          </TRPCProvider>
        </SessionProvider>
      );
    },
  ],
};

export default preview;
