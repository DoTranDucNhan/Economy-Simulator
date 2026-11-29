/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: {
          950: '#070b14',
          900: '#0b1220',
          850: '#0f182a',
          800: '#141f35',
          700: '#1d2a44',
          600: '#2a3a5a',
        },
        profit: '#22c55e',
        loss: '#f43f5e',
        gold: '#f5b83d',
      },
      keyframes: {
        'radar-spin': { to: { transform: 'rotate(360deg)' } },
        'slide-up': { from: { transform: 'translateY(16px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        'pop': { '0%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.12)' }, '100%': { transform: 'scale(1)' } },
        'float-up': { '0%': { transform: 'translateY(0)', opacity: '1' }, '100%': { transform: 'translateY(-42px)', opacity: '0' } },
        'glow': { '0%, 100%': { opacity: '0.75' }, '50%': { opacity: '1' } },
      },
      animation: {
        'radar-spin': 'radar-spin 4s linear infinite',
        'slide-up': 'slide-up 0.25s ease-out',
        'pop': 'pop 0.35s ease-out',
        'float-up': 'float-up 1.2s ease-out forwards',
        'glow': 'glow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
