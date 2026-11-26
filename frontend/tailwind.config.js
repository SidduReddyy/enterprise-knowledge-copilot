/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cyber: {
          950: '#04060d',
          900: '#070b18',
          850: '#0b1124',
          800: '#101935',
          700: '#17244a',
          card: 'rgba(12, 18, 38, 0.72)',
          glass: 'rgba(255, 255, 255, 0.03)',
        },
        brand: {
          50: '#f0f7ff',
          100: '#e0effe',
          200: '#b9dffe',
          300: '#7cc3fd',
          400: '#36a3f9',
          500: '#0c87eb',
          600: '#026bc9',
          700: '#0255a2',
          800: '#064885',
          900: '#0a3d6e',
          950: '#072749',
        },
        neon: {
          cyan: '#00f2fe',
          blue: '#4facfe',
          violet: '#a855f7',
          purple: '#c084fc',
          emerald: '#10b981',
          rose: '#f43f5e',
        },
        navy: {
          800: '#11182c',
          850: '#0c1222',
          900: '#080d19',
          950: '#04070f',
        }
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'glass-gradient': 'linear-gradient(135deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.01) 100%)',
        'cyber-gradient': 'linear-gradient(135deg, #070b18 0%, #0c1224 50%, #101935 100%)',
        'electric-gradient': 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 50%, #06b6d4 100%)',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-lg': '0 12px 48px 0 rgba(0, 0, 0, 0.55)',
        'neon-cyan': '0 0 25px rgba(6, 182, 212, 0.25)',
        'neon-blue': '0 0 25px rgba(59, 130, 246, 0.25)',
        'neon-violet': '0 0 25px rgba(139, 92, 246, 0.25)',
        'neon-emerald': '0 0 25px rgba(16, 185, 129, 0.25)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow-spin': 'spin 12s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        }
      }
    },
  },
  plugins: [],
}
