/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: '#1E3A8A',
          hover: '#1E40AF',
          soft: '#EEF2FF',
          line: '#C7D2FE',
        },
      },
    },
  },
  plugins: [],
};
