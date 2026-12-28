/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        surface: 'var(--surface)',
        raised: 'var(--raised)',
        foreground: 'var(--text)',
        muted: 'var(--muted-text)',
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--text-on-primary)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--text-on-accent)',
        },
        danger: {
          DEFAULT: 'var(--danger)',
          foreground: 'var(--text-on-danger)',
        },
        border: 'var(--border)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-slow': 'bounce 2s infinite',
        'fade-in': 'fadeIn 0.35s ease-out',
        'slide-up': 'slideUp 0.28s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      boxShadow: {
        glow: '0 8px 24px rgba(0, 0, 0, 0.08)',
        'glow-lg': '0 16px 40px rgba(0, 0, 0, 0.14)',
      },
    },
  },
  plugins: [],
};
