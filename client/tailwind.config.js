/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html" // added (important for React apps)
  ],
  theme: {
    extend: {
      colors: {
        border: '#2d2d2d',
        background: '#121212',
        foreground: '#ffffff',
        input: '#1a1a1a',
        ring: '#00e9bf',
        card: '#191919',
        'card-foreground': '#ffffff',
        'muted-foreground': '#9ca3af',
        primary: {
          50: '#e5fdf8',
          100: '#ccfaef',
          200: '#99f6df',
          300: '#66f2cf',
          400: '#33edbf',
          500: '#00e9bf',
          600: '#00ba99',
          700: '#008c73',
          800: '#005d4c',
          900: '#002f26',
        },
        secondary: {
          50: '#fafafa',
          100: '#333333',
          200: '#2d2d2d',
          300: '#262626',
          400: '#202020',
          500: '#1a1a1a',
          600: '#141414',
          700: '#0f0f0f',
          800: '#0a0a0a',
          900: '#050505',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        fade: 'fadeIn 0.5s ease-in-out',
        slide: 'slideUp 0.3s ease-out',
        pulseSlow: 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: 0 },
          '100%': { opacity: 1 },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        },
      },
    },
  },
  plugins: [],
}