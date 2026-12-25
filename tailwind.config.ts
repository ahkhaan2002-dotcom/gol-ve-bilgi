import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#050811',
          900: '#090F1E',
          800: '#101A30',
          700: '#182644',
        },
        neon: {
          DEFAULT: '#16E06B',
          glow: '#22FF82',
          dark: '#0FA850',
        },
        brand: {
          red: '#E11D2E',
          gold: '#F5B700',
          goldSoft: '#FDE047',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 24px rgba(22, 224, 107, 0.25)',
        gold: '0 0 28px rgba(245, 183, 0, 0.28)',
      },
    },
  },
  plugins: [],
} satisfies Config;
