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
        ink: {
          900: '#030303',
          800: '#060606',
          700: '#090909',
          600: '#0d0d0d',
          500: '#111111',
        },
        bone: {
          DEFAULT: '#F3F1EB',
          soft: '#8A8781',
          mute: '#7D7973',
        },
        ember: {
          DEFAULT: '#FF6A00',
          bright: '#FF8A24',
          deep: '#B84400',
          glow: 'rgba(255,106,0,0.55)',
        },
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
