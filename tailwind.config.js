/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Arial', 'Helvetica', 'sans-serif'],
        mono: ['Arial', 'Helvetica', 'sans-serif'],
      },
      /* Bảng màu tối giản, dịu mắt (Clean Minimalist Dashboard). */
      colors: {
        app: '#12151B',
        surface: '#1A1F28',
        inset: '#161A22',
        line: '#2A313E',
        fg: '#E5E7EB',
        muted: '#9CA3AF',
        subtle: '#6B7280',
        accent: { DEFAULT: '#3B82F6', hover: '#2563EB' },
        profit: '#34D399',
        loss: '#F87171',
        usd: '#EAB308',
      },
      keyframes: {
        'radar-spin': { to: { transform: 'rotate(360deg)' } },
        'slide-up': { from: { transform: 'translateY(8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        'float-up': { '0%': { transform: 'translateY(0)', opacity: '1' }, '100%': { transform: 'translateY(-24px)', opacity: '0' } },
      },
      animation: {
        'radar-spin': 'radar-spin 4s linear infinite',
        'slide-up': 'slide-up 0.2s ease-out',
        'float-up': 'float-up 1s ease-out forwards',
      },
    },
  },
  plugins: [],
};
