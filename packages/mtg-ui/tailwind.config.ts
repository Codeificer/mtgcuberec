import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/**/*.{ts,tsx}',
    './stories/**/*.{ts,tsx}',
    // Consuming apps — paths relative to their own roots via transpilePackages
    '../../core-rec/components/**/*.{ts,tsx}',
    '../../core-rec/app/**/*.{ts,tsx}',
    '../../apps/mtg-admin/src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      colors: {
        /* ── Shadcn-compat tokens (consumed by Radix UI components) ── */
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },

        /* ── CubeRec semantic design tokens ── */
        cr: {
          background:         'var(--cr-background)',
          'background-subtle': 'var(--cr-background-subtle)',
          surface:            'var(--cr-surface)',
          'surface-elevated': 'var(--cr-surface-elevated)',
          'surface-hover':    'var(--cr-surface-hover)',
          'surface-selected': 'var(--cr-surface-selected)',

          foreground:            'var(--cr-foreground)',
          'foreground-secondary':'var(--cr-foreground-secondary)',
          'foreground-muted':    'var(--cr-foreground-muted)',
          'foreground-disabled': 'var(--cr-foreground-disabled)',

          border:       'var(--cr-border)',
          'border-strong': 'var(--cr-border-strong)',

          primary:            'var(--cr-primary)',
          'primary-hover':    'var(--cr-primary-hover)',
          'primary-active':   'var(--cr-primary-active)',
          'primary-subtle':   'var(--cr-primary-subtle)',
          'primary-fg':       'var(--cr-primary-foreground)',

          secondary:         'var(--cr-secondary)',
          'secondary-hover': 'var(--cr-secondary-hover)',
          'secondary-subtle':'var(--cr-secondary-subtle)',

          success: 'var(--cr-success)',
          warning: 'var(--cr-warning)',
          danger:  'var(--cr-danger)',
          info:    'var(--cr-info)',

          favorite: 'var(--cr-favorite)',
          link:     'var(--cr-link)',

          'nav-bg':      'var(--cr-nav-background)',
          'nav-fg':      'var(--cr-nav-foreground)',
          'nav-muted':   'var(--cr-nav-muted)',
          'nav-active':  'var(--cr-nav-active)',
          'nav-active-bg': 'var(--cr-nav-active-bg)',
          'nav-border':  'var(--cr-nav-border)',

          'card-bg':          'var(--cr-card-background)',
          'card-border':      'var(--cr-card-border)',
          'card-hover-border':'var(--cr-card-hover-border)',

          'input-bg':          'var(--cr-input-background)',
          'input-border':      'var(--cr-input-border)',
          'input-focus-border':'var(--cr-input-focus-border)',
          'input-placeholder': 'var(--cr-input-placeholder)',

          'badge-bg':     'var(--cr-badge-background)',
          'badge-fg':     'var(--cr-badge-foreground)',
          'badge-border': 'var(--cr-badge-border)',
        },

        /* ── MTG color identity colors (preserved) ── */
        white: {
          DEFAULT: '#F8F6D8',
          dark: '#E8E6C8',
        },
        blue: {
          DEFAULT: '#0E68AB',
          dark: '#0A4F7C',
        },
        black: {
          DEFAULT: '#150B00',
          dark: '#0A0500',
        },
        red: {
          DEFAULT: '#D3202A',
          dark: '#A01A21',
        },
        green: {
          DEFAULT: '#00733E',
          dark: '#00522C',
        },
        colorless: {
          DEFAULT: '#CAC5C0',
          dark: '#9A958F',
        },
        multicolor: {
          DEFAULT: '#F9E084',
          dark: '#E9D074',
        },
      },

      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        /* CubeRec tokens */
        'cr-xs': 'var(--cr-radius-xs)',
        'cr-sm': 'var(--cr-radius-sm)',
        'cr-md': 'var(--cr-radius-md)',
        'cr-lg': 'var(--cr-radius-lg)',
        'cr-xl': 'var(--cr-radius-xl)',
        'cr-2xl':'var(--cr-radius-2xl)',
      },

      spacing: {
        'cr-1':  'var(--cr-space-1)',
        'cr-2':  'var(--cr-space-2)',
        'cr-3':  'var(--cr-space-3)',
        'cr-4':  'var(--cr-space-4)',
        'cr-5':  'var(--cr-space-5)',
        'cr-6':  'var(--cr-space-6)',
        'cr-8':  'var(--cr-space-8)',
        'cr-10': 'var(--cr-space-10)',
        'cr-12': 'var(--cr-space-12)',
        'cr-16': 'var(--cr-space-16)',
      },

      maxWidth: {
        'cr-content': 'var(--cr-content-max-width)',
      },

      height: {
        'cr-navbar': 'var(--cr-navbar-height)',
      },

      boxShadow: {
        'cr-sm':   'var(--cr-shadow-sm)',
        'cr-md':   'var(--cr-shadow-md)',
        'cr-lg':   'var(--cr-shadow-lg)',
        'cr-card': 'var(--cr-card-shadow)',
        'cr-card-hover': 'var(--cr-card-hover-shadow)',
      },

      transitionDuration: {
        'cr-fast':   '120',
        'cr-normal': '200',
      },

      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },

      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
