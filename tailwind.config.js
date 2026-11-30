/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#08090a',
          900: '#0d0f10',
          850: '#111315',
          800: '#16181a',
          750: '#1c1f21',
          700: '#232629',
          600: '#2e3236',
          500: '#3d4247',
        },
        lime: {
          DEFAULT: '#c6f94e',
          soft: '#d7ff7a',
          deep: '#a8dd2b',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        '2.5xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(198,249,78,0.35), 0 10px 40px -12px rgba(198,249,78,0.45)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        pulseRing: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.35' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.32s cubic-bezier(0.22,1,0.36,1) both',
        'pop-in': 'pop-in 0.2s ease-out both',
        'pulse-ring': 'pulseRing 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
