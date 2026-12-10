/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        apexBg: '#0B0D12',
        apexCard: '#141821',
        apexRed: '#E11D48',
        apexGold: '#D4AF37',
      },
      fontFamily: {
        sans: ['Be Vietnam Pro', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
