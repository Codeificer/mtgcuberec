'use client';

import { useEffect } from 'react';
import { SessionProvider } from 'next-auth/react';
import { useTheme } from 'next-themes';
import { ThemeProvider } from '@/components/theme-provider';
import { TRPCProvider } from '@/lib/trpc/client';
import { ImportJobProvider } from '@/lib/import-job-context';
import { ImportProgressToast } from '@/components/import-progress-toast';
import {
  loadFullThemeConfig,
  applyThemeColors,
  applyAppearanceConfig,
  applyBrandingConfig,
} from '@/lib/theme-config';

/**
 * Applies the saved theme config to the DOM on mount and whenever the
 * resolved theme (light/dark) changes so --cr-hero-image always reflects
 * the correct mode variant.
 */
function ThemeConfigApplier() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const config = loadFullThemeConfig();
    const isDark = resolvedTheme === 'dark';
    applyThemeColors(isDark ? config.dark : config.light);
    applyAppearanceConfig(config.appearance);
    applyBrandingConfig(config.branding);
  }, [resolvedTheme]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <ThemeConfigApplier />
        <TRPCProvider>
          <ImportJobProvider>
            {children}
            <ImportProgressToast />
          </ImportJobProvider>
        </TRPCProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
