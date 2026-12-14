/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f2',
          200: '#bfd0e8',
          300: '#94b0d7',
          400: '#6288c2',
          500: '#3f67ab',
          600: '#2e5090',
          700: '#254075',
          800: '#1f3560',
          900: '#0f1c36',
          950: '#091124',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
