/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        cloud: '#FFFFFF',
        blue: '#2563EB',
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: 'var(--card)',
        surface: 'var(--surface)',
        accent: 'var(--accent)',
        border: 'var(--border)',
      },
      fontFamily: {
        sans: ['Delight', 'Malinton', 'sans-serif'],
        serif: ['Malinton', 'Delight', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
