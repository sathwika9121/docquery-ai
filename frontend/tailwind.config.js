/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0a1128',
          800: '#0f1c3f',
          700: '#162856'
        }
      }
    }
  },
  plugins: []
};
