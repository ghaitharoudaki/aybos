/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Chilled-aisle greys: the page is the floor, sheets sit on it.
        floor: '#e9edf0',
        sheet: '#ffffff',
        ink: { DEFAULT: '#1b2230', soft: '#4a5568' },
        rail: '#c3cbd4',
        // Blueberry: actions and navigation.
        berry: { DEFAULT: '#2f3e9e', deep: '#232f7a', wash: '#e6e9f8' },
        // Shelf-tag yellow: kept for the price tag alone.
        tag: { DEFAULT: '#ffd21f', deep: '#e3b500' },
        // Chart colours, checked for colour-blind readers. Each one always means the same thing.
        chart: { cash: '#4a5bc4', card: '#0f9b8e' },
        // Reserved for state. Never decorative.
        ok: { DEFAULT: '#1a7044', wash: '#dff3e8' },
        low: { DEFAULT: '#8f4700', wash: '#ffe9cf', solid: '#b85c00' },
        out: { DEFAULT: '#a81e14', wash: '#fde4e1' },
      },
      fontFamily: {
        sans: ['"Sofia Sans Variable"', '"Readex Pro Variable"', 'system-ui', 'sans-serif'],
        tag: ['"Sofia Sans Extra Condensed"', '"Sofia Sans Variable"', 'sans-serif'],
      },
      fontSize: {
        // Sofia Sans sets small, so the scale starts one step up.
        sm: ['0.9375rem', '1.375rem'],
        base: ['1.0625rem', '1.5rem'],
        lg: ['1.25rem', '1.625rem'],
        xl: ['1.5625rem', '1.875rem'],
        '2xl': ['1.9375rem', '2.25rem'],
      },
    },
  },
  plugins: [],
}
