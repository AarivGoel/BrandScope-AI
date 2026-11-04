/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        coral: {
          DEFAULT: '#E67E5F',
          light: '#F4A98A',
          dark: '#D4694A',
        },
        charcoal: {
          DEFAULT: '#1A1A1A',
          light: '#333333',
        },
        beige: {
          DEFAULT: '#FAF8F5',
          dark: '#F0EDE8',
        },
        border: '#E0E0E0',
        muted: '#666666',
      },
      fontFamily: {
        display: ["'Playfair Display'", 'serif'],
        body: ["'DM Sans'", 'sans-serif'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
}
