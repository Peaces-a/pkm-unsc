/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#f6f6f6',
          100: '#f0f0f0',
          200: '#e6e6e6',
          300: '#d4d4d4',
          500: '#888888',
          700: '#3a3a3a',
          800: '#2a2a2a',
          900: '#242424',
        },
        flag: {
          info: '#4b92db',
          green: '#4d7c5b',
          red: '#a13535',
          amber: '#b8762a',
        },
      },
      fontFamily: {
        serif: ['Georgia', 'Songti SC', 'serif'],
      },
    },
  },
  plugins: [],
}
