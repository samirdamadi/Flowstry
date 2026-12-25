/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Vazirmatn Variable"', 'Vazirmatn', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        lab: {
          bg: '#050811',
          surface: '#0b1120',
          panel: '#0e1629',
          border: 'rgba(148, 163, 184, 0.16)',
          accent: '#38bdf8',
          emerald: '#10b981',
          gold: '#f59e0b',
        },
      },
    },
  },
  plugins: [],
};
