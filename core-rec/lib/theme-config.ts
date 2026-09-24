/**
 * CubeRec Theme Configuration
 *
 * This is the single source of truth for the design system.
 * All visual properties are expressed as typed configuration objects.
 * Components consume semantic CSS variables — never raw values from this file.
 *
 * Architecture:
 *  1. ThemeConfig describes the full token set for one theme.
 *  2. AppearanceConfig describes non-color, shared appearance settings.
 *  3. BrandingConfig describes configurable brand/hero imagery.
 *  4. applyThemeConfig() writes these as CSS custom properties onto :root/.dark.
 *  5. loadAppearanceConfig()/saveAppearanceConfig() persist to localStorage.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface ThemeColors {
  background:          string;
  backgroundSubtle:    string;
  surface:             string;
  surfaceElevated:     string;
  surfaceHover:        string;
  surfaceSelected:     string;

  foreground:          string;
  foregroundSecondary: string;
  foregroundMuted:     string;
  foregroundDisabled:  string;

  border:              string;
  borderStrong:        string;

  primary:             string;
  primaryHover:        string;
  primaryActive:       string;
  primarySubtle:       string;
  primaryForeground:   string;

  secondary:           string;
  secondaryHover:      string;
  secondarySubtle:     string;

  success:             string;
  warning:             string;
  danger:              string;
  info:                string;

  favorite:            string;
  link:                string;
  focusRing:           string;

  // Navigation
  navBackground:       string;
  navForeground:       string;
  navMuted:            string;
  navActive:           string;
  navActiveBg:         string;
  navBorder:           string;

  // Cards
  cardBackground:      string;
  cardBorder:          string;
  cardHoverBorder:     string;
  cardShadow:          string;
  cardHoverShadow:     string;

  // Inputs
  inputBackground:     string;
  inputBorder:         string;
  inputFocusBorder:    string;
  inputPlaceholder:    string;

  // Badges
  badgeBackground:     string;
  badgeForeground:     string;
  badgeBorder:         string;

  // Shadows
  shadowSm:            string;
  shadowMd:            string;
  shadowLg:            string;
}

export interface AppearanceConfig {
  // Radii
  radiusXs:   string;
  radiusSm:   string;
  radiusMd:   string;
  radiusLg:   string;
  radiusXl:   string;
  radius2xl:  string;

  // Typography
  fontFamily:       string;
  fontSizeBase:     string;

  // Layout
  contentMaxWidth:  string;
  pagePadding:      string;
  cardGap:          string;
  sectionGap:       string;

  // Motion
  transitionFast:   string;
  transitionNormal: string;
}

export interface BrandingConfig {
  /** URL of the hero artwork for light mode. Empty string = no hero art. */
  heroImageLight:    string;
  /** URL of the hero artwork for dark mode. Empty string = no hero art. */
  heroImageDark:     string;
  /** Position of the hero artwork (CSS background-position). */
  heroPosition:      string;
}

export interface FullThemeConfig {
  light:      ThemeColors;
  dark:       ThemeColors;
  appearance: AppearanceConfig;
  branding:   BrandingConfig;
}

// ─────────────────────────────────────────────────────────────────────────────
// Default token values
// ─────────────────────────────────────────────────────────────────────────────

export const defaultLight: ThemeColors = {
  background:          '#F7F9F7',
  backgroundSubtle:    '#EFF4F1',
  surface:             '#FFFFFF',
  surfaceElevated:     '#FFFFFF',
  surfaceHover:        '#F2F6F3',
  surfaceSelected:     '#E8F2EC',

  foreground:          '#17211F',
  foregroundSecondary: '#53615D',
  foregroundMuted:     '#7B8984',
  foregroundDisabled:  '#A8B5B0',

  border:              '#DCE5E0',
  borderStrong:        '#C8D5CE',

  primary:             '#087A5B',
  primaryHover:        '#06664C',
  primaryActive:       '#054F3A',
  primarySubtle:       'rgba(8, 122, 91, 0.10)',
  primaryForeground:   '#FFFFFF',

  secondary:           '#397BE8',
  secondaryHover:      '#2968D0',
  secondarySubtle:     'rgba(57, 123, 232, 0.10)',

  success:             '#16a34a',
  warning:             '#d97706',
  danger:              '#dc2626',
  info:                '#0284c7',

  favorite:            '#e11d48',
  link:                '#087A5B',
  focusRing:           '#087A5B',

  navBackground:       '#FFFFFF',
  navForeground:       '#17211F',
  navMuted:            '#7B8984',
  navActive:           '#087A5B',
  navActiveBg:         'rgba(8, 122, 91, 0.08)',
  navBorder:           '#DCE5E0',

  cardBackground:      '#FFFFFF',
  cardBorder:          '#DCE5E0',
  cardHoverBorder:     '#A8CABC',
  cardShadow:          '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
  cardHoverShadow:     '0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.05)',

  inputBackground:     '#FFFFFF',
  inputBorder:         '#C8D5CE',
  inputFocusBorder:    '#087A5B',
  inputPlaceholder:    '#A8B5B0',

  badgeBackground:     'rgba(8, 122, 91, 0.10)',
  badgeForeground:     '#087A5B',
  badgeBorder:         'rgba(8, 122, 91, 0.20)',

  shadowSm:            '0 1px 2px rgba(0,0,0,0.05)',
  shadowMd:            '0 2px 8px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05)',
  shadowLg:            '0 8px 24px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.06)',
};

export const defaultDark: ThemeColors = {
  background:          '#07111D',
  backgroundSubtle:    '#0A1523',
  surface:             '#0D1928',
  surfaceElevated:     '#122033',
  surfaceHover:        '#16263A',
  surfaceSelected:     '#1A2E44',

  foreground:          '#F7F8FC',
  foregroundSecondary: '#B6C0D0',
  foregroundMuted:     '#7E8A9D',
  foregroundDisabled:  '#4A5568',

  border:              '#233249',
  borderStrong:        '#344967',

  primary:             '#7C5CFC',
  primaryHover:        '#8D72FF',
  primaryActive:       '#9D87FF',
  primarySubtle:       'rgba(124, 92, 252, 0.14)',
  primaryForeground:   '#FFFFFF',

  secondary:           '#4F8CFF',
  secondaryHover:      '#6B9FFF',
  secondarySubtle:     'rgba(79, 140, 255, 0.12)',

  success:             '#22c55e',
  warning:             '#f59e0b',
  danger:              '#f87171',
  info:                '#38bdf8',

  favorite:            '#fb7185',
  link:                '#7C5CFC',
  focusRing:           '#7C5CFC',

  navBackground:       '#07111D',
  navForeground:       '#F7F8FC',
  navMuted:            '#7E8A9D',
  navActive:           '#7C5CFC',
  navActiveBg:         'rgba(124, 92, 252, 0.12)',
  navBorder:           '#233249',

  cardBackground:      '#0D1928',
  cardBorder:          '#233249',
  cardHoverBorder:     '#4F6A8A',
  cardShadow:          '0 1px 3px rgba(0,0,0,0.30)',
  cardHoverShadow:     '0 4px 16px rgba(0,0,0,0.40)',

  inputBackground:     '#0D1928',
  inputBorder:         '#344967',
  inputFocusBorder:    '#7C5CFC',
  inputPlaceholder:    '#4A5568',

  badgeBackground:     'rgba(124, 92, 252, 0.14)',
  badgeForeground:     '#9D87FF',
  badgeBorder:         'rgba(124, 92, 252, 0.25)',

  shadowSm:            '0 1px 3px rgba(0,0,0,0.30)',
  shadowMd:            '0 2px 12px rgba(0,0,0,0.40)',
  shadowLg:            '0 8px 32px rgba(0,0,0,0.50)',
};

export const defaultAppearance: AppearanceConfig = {
  radiusXs:   '2px',
  radiusSm:   '4px',
  radiusMd:   '8px',
  radiusLg:   '12px',
  radiusXl:   '16px',
  radius2xl:  '24px',

  fontFamily:      "'Inter', system-ui, -apple-system, sans-serif",
  fontSizeBase:    '15px',

  contentMaxWidth: '1280px',
  pagePadding:     '24px',
  cardGap:         '20px',
  sectionGap:      '48px',

  transitionFast:   '120ms ease',
  transitionNormal: '200ms ease',
};

export const defaultBranding: BrandingConfig = {
  heroImageLight: '',
  heroImageDark:  '',
  heroPosition:   'center',
};

export const defaultThemeConfig: FullThemeConfig = {
  light:      defaultLight,
  dark:       defaultDark,
  appearance: defaultAppearance,
  branding:   defaultBranding,
};

// ─────────────────────────────────────────────────────────────────────────────
// CSS variable mapping
// Maps ThemeColors keys → CSS variable names
// ─────────────────────────────────────────────────────────────────────────────

const colorVarMap: Record<keyof ThemeColors, string> = {
  background:          '--cr-background',
  backgroundSubtle:    '--cr-background-subtle',
  surface:             '--cr-surface',
  surfaceElevated:     '--cr-surface-elevated',
  surfaceHover:        '--cr-surface-hover',
  surfaceSelected:     '--cr-surface-selected',
  foreground:          '--cr-foreground',
  foregroundSecondary: '--cr-foreground-secondary',
  foregroundMuted:     '--cr-foreground-muted',
  foregroundDisabled:  '--cr-foreground-disabled',
  border:              '--cr-border',
  borderStrong:        '--cr-border-strong',
  primary:             '--cr-primary',
  primaryHover:        '--cr-primary-hover',
  primaryActive:       '--cr-primary-active',
  primarySubtle:       '--cr-primary-subtle',
  primaryForeground:   '--cr-primary-foreground',
  secondary:           '--cr-secondary',
  secondaryHover:      '--cr-secondary-hover',
  secondarySubtle:     '--cr-secondary-subtle',
  success:             '--cr-success',
  warning:             '--cr-warning',
  danger:              '--cr-danger',
  info:                '--cr-info',
  favorite:            '--cr-favorite',
  link:                '--cr-link',
  focusRing:           '--cr-focus-ring',
  navBackground:       '--cr-nav-background',
  navForeground:       '--cr-nav-foreground',
  navMuted:            '--cr-nav-muted',
  navActive:           '--cr-nav-active',
  navActiveBg:         '--cr-nav-active-bg',
  navBorder:           '--cr-nav-border',
  cardBackground:      '--cr-card-background',
  cardBorder:          '--cr-card-border',
  cardHoverBorder:     '--cr-card-hover-border',
  cardShadow:          '--cr-card-shadow',
  cardHoverShadow:     '--cr-card-hover-shadow',
  inputBackground:     '--cr-input-background',
  inputBorder:         '--cr-input-border',
  inputFocusBorder:    '--cr-input-focus-border',
  inputPlaceholder:    '--cr-input-placeholder',
  badgeBackground:     '--cr-badge-background',
  badgeForeground:     '--cr-badge-foreground',
  badgeBorder:         '--cr-badge-border',
  shadowSm:            '--cr-shadow-sm',
  shadowMd:            '--cr-shadow-md',
  shadowLg:            '--cr-shadow-lg',
};

const appearanceVarMap: Record<keyof AppearanceConfig, string> = {
  radiusXs:        '--cr-radius-xs',
  radiusSm:        '--cr-radius-sm',
  radiusMd:        '--cr-radius-md',
  radiusLg:        '--cr-radius-lg',
  radiusXl:        '--cr-radius-xl',
  radius2xl:       '--cr-radius-2xl',
  fontFamily:      '--cr-font-family',
  fontSizeBase:    '--cr-font-size-base',
  contentMaxWidth: '--cr-content-max-width',
  pagePadding:     '--cr-page-padding',
  cardGap:         '--cr-card-gap',
  sectionGap:      '--cr-section-gap',
  transitionFast:  '--cr-transition-fast',
  transitionNormal:'--cr-transition-normal',
};

// ─────────────────────────────────────────────────────────────────────────────
// Apply helpers (browser-only)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Write ThemeColors values as CSS custom properties on the given element.
 * Called live when the user adjusts colors in the theme editor.
 */
export function applyThemeColors(colors: ThemeColors, el: HTMLElement = document.documentElement) {
  for (const [key, varName] of Object.entries(colorVarMap)) {
    const value = colors[key as keyof ThemeColors];
    if (value) el.style.setProperty(varName, value);
  }
}

/**
 * Write AppearanceConfig values as CSS custom properties.
 */
export function applyAppearanceConfig(appearance: AppearanceConfig, el: HTMLElement = document.documentElement) {
  for (const [key, varName] of Object.entries(appearanceVarMap)) {
    const value = appearance[key as keyof AppearanceConfig];
    if (value) el.style.setProperty(varName, value);
  }
}

/**
 * Apply branding config (hero images are handled via data attributes / CSS variables
 * on a separate element).
 */
export function applyBrandingConfig(branding: BrandingConfig, el: HTMLElement = document.documentElement) {
  el.style.setProperty('--cr-hero-image-light', branding.heroImageLight ? `url(${branding.heroImageLight})` : 'none');
  el.style.setProperty('--cr-hero-image-dark',  branding.heroImageDark  ? `url(${branding.heroImageDark})`  : 'none');
  el.style.setProperty('--cr-hero-position',    branding.heroPosition || 'center');

  // --cr-hero-image resolves to the correct mode variant via CSS.
  // We also set it directly here so it works immediately on apply without
  // waiting for a CSS media query re-evaluation.
  const isDark = el.classList.contains('dark');
  const activeUrl = isDark ? branding.heroImageDark : branding.heroImageLight;
  el.style.setProperty('--cr-hero-image', activeUrl ? `url(${activeUrl})` : 'none');
}

// ─────────────────────────────────────────────────────────────────────────────
// LocalStorage persistence
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'cuberec:theme-config';

export function loadFullThemeConfig(): FullThemeConfig {
  if (typeof window === 'undefined') return defaultThemeConfig;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultThemeConfig;
    const parsed = JSON.parse(raw) as Partial<FullThemeConfig>;
    return {
      light:      { ...defaultLight,      ...(parsed.light      ?? {}) },
      dark:       { ...defaultDark,       ...(parsed.dark       ?? {}) },
      appearance: { ...defaultAppearance, ...(parsed.appearance ?? {}) },
      branding:   { ...defaultBranding,   ...(parsed.branding   ?? {}) },
    };
  } catch {
    return defaultThemeConfig;
  }
}

export function saveFullThemeConfig(config: FullThemeConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

export function resetFullThemeConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

/**
 * Reads the saved config and applies it to the DOM.
 * Call once on startup (inside a useEffect with no deps) to restore
 * user customizations without a FOUC.
 */
export function initThemeConfig(): void {
  const config = loadFullThemeConfig();
  const isDark = document.documentElement.classList.contains('dark');
  const colors = isDark ? config.dark : config.light;
  applyThemeColors(colors);
  applyAppearanceConfig(config.appearance);
  applyBrandingConfig(config.branding);
}
