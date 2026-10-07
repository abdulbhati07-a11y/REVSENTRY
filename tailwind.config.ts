import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Channel-based tokens: the actual RGB lives in CSS variables
        // (app/globals.css) so a whole palette can be swapped per theme, while
        // the `<alpha-value>` placeholder keeps every Tailwind alpha modifier
        // (`bg-ink-900/50`, `border-bone/[0.06]`) working exactly as before.
        // The names are roles, not hues — `ink-900` is the page ground and
        // `bone` is the text in both themes, and globals.css carries the two
        // palettes (dark by default, light under prefers-color-scheme).
        ink: {
          900: 'rgb(var(--ink-900-rgb) / <alpha-value>)',
          800: 'rgb(var(--ink-800-rgb) / <alpha-value>)',
          700: 'rgb(var(--ink-700-rgb) / <alpha-value>)',
          600: 'rgb(var(--ink-600-rgb) / <alpha-value>)',
          500: 'rgb(var(--ink-500-rgb) / <alpha-value>)',
        },
        bone: {
          DEFAULT: 'rgb(var(--bone-rgb) / <alpha-value>)',
          soft: 'rgb(var(--bone-soft-rgb) / <alpha-value>)',
          mute: 'rgb(var(--bone-mute-rgb) / <alpha-value>)',
        },
        ember: {
          DEFAULT: 'rgb(var(--ember-rgb) / <alpha-value>)',
          bright: 'rgb(var(--ember-bright-rgb) / <alpha-value>)',
          deep: 'rgb(var(--ember-deep-rgb) / <alpha-value>)',
          // Label colour for text sitting ON an ember fill.
          fg: 'rgb(var(--ember-fg-rgb) / <alpha-value>)',
          glow: 'rgb(var(--ember-rgb) / 0.55)',
        },
        // The two supporting accents. Deliberately *not* aliases of `ember`:
        // they are the restraint valves — the AI layer reads violet and the
        // premium tier reads gold, so neither has to borrow the primary and
        // turn the page into one colour.
        ai: 'rgb(var(--ai-rgb) / <alpha-value>)',
        gold: 'rgb(var(--gold-rgb) / <alpha-value>)',
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-space-grotesk)', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        ultra: '0.42em',
        wider2: '0.28em',
      },
      fontSize: {
        mega: 'clamp(3.2rem, 13vw, 14rem)',
        giant: 'clamp(2.6rem, 9vw, 9rem)',
        huge: 'clamp(2rem, 6vw, 5.5rem)',
        micro: '0.6875rem',
      },
      screens: {
        xs: '390px',
      },
      transitionTimingFunction: {
        cinematic: 'cubic-bezier(0.16, 1, 0.3, 1)',
        expo: 'cubic-bezier(0.87, 0, 0.13, 1)',
      },
      keyframes: {
        'ember-pulse': {
          '0%, 100%': { opacity: '0.55', transform: 'scaleX(1)' },
          '50%': { opacity: '1', transform: 'scaleX(1.04)' },
        },
        'scan': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'blink': {
          '0%, 60%, 100%': { opacity: '1' },
          '30%': { opacity: '0.25' },
        },
      },
      animation: {
        'ember-pulse': 'ember-pulse 4.5s cubic-bezier(0.16,1,0.3,1) infinite',
        scan: 'scan 5s linear infinite',
        blink: 'blink 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
