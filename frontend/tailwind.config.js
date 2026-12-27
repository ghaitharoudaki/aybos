/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm paper greys: the page is the floor, panels lie on it, the menu stands beside it.
        floor: '#f6f4ee',
        side: '#eeebe3',
        sheet: '#ffffff',
        ink: { DEFAULT: '#1b1a17', soft: '#5b584f' },
        rail: '#dcd8cc',
        // Blue: buttons, links and the current place in the menu.
        berry: { DEFAULT: '#23399b', deep: '#1a2b78', wash: '#e8ecf9' },
        // Shelf-tag yellow: kept for the price tag alone.
        tag: { DEFAULT: '#ffd21f', deep: '#e3b500' },
        // Chart colours, checked for colour-blind readers. Each one always means the same thing.
        chart: { cash: '#4a5bc4', card: '#0f9b8e', quiet: '#a9a492' },
        // Reserved for state. Never decorative.
        ok: { DEFAULT: '#1a6b43', wash: '#e4f3ea' },
        low: { DEFAULT: '#85500a', wash: '#fbf0d9', solid: '#c98a1b' },
        critical: { DEFAULT: '#a63f0c', wash: '#fdeadd', solid: '#d4602a' },
        out: { DEFAULT: '#a81e14', wash: '#fce5e2' },
      },
      fontFamily: {
        sans: ['"Geist Variable"', '"Readex Pro Variable"', 'system-ui', 'sans-serif'],
        tag: ['"Sofia Sans Extra Condensed"', '"Geist Variable"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
