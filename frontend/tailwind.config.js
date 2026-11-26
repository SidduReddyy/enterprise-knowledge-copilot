/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5ff',
          100: '#e0ecff',
          200: '#c7dcff',
          300: '#9ec4ff',
          400: '#6ea2ff',
          500: '#437dff',
          600: '#2359f5',
          700: '#1742df',
          800: '#1836b4',
          900: '#19308e',
          950: '#0f1c54',
        },
        navy: {
          800: '#141e33',
          900: '#0d1527',
          950: '#070c18',
        }
      }
    },
  },
  plugins: [],
}
