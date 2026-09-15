/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      boxShadow: {
        'glow': '0 0 24px rgba(34, 211, 238, 0.18)',
        'glow-lg': '0 0 45px rgba(34, 211, 238, 0.24)',
        'card': '0 18px 50px rgba(2, 6, 23, 0.22)',
      },
      keyframes: {
        'gradient-pan': { '0%, 100%': { backgroundPosition: '0% 50%' }, '50%': { backgroundPosition: '100% 50%' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'gradient-pan': 'gradient-pan 5s ease infinite',
        shimmer: 'shimmer 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
