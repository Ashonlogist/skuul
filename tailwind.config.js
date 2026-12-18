/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        skuul: {
          primary: '#1a4f8a',
          secondary: '#d4a373',
          accent: '#60a5fa',
          surface: '#0a0a0c',
          surface2: '#111114',
          white: '#ffffff',
        }
      },
      fontFamily: {
        sans: ['system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
