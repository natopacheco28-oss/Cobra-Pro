/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: '#20232B',
        deepblue: '#263A5B',
        electric: '#4778E8',
        turquoise: '#24B8A6',
        gold: '#D6A84B',
        lightbg: '#F4F6FA',
        success: '#20A675',
        warning: '#F0A33B',
        danger: '#DF5B63',
        ink: '#202534',
        muted: '#788195',
        outline: '#D5DBE6',
        surfacevar: '#EDF1F8',
        primarycontainer: '#DCE7FC',
        secondarycontainer: '#D3F4EF',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px rgba(32, 35, 43, 0.06)',
        fab: '0 8px 20px rgba(71, 120, 232, 0.35)',
      },
      borderRadius: {
        xl2: '20px',
      },
    },
  },
  plugins: [],
};
