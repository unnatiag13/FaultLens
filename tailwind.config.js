/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          950: '#FAFAF9',
          900: '#F5F5F4',
          850: '#FFFFFF',
          800: '#E7E5E4',
          750: '#D6D3D1',
          700: '#C4C0BC',
          600: '#A8A29E',
          500: '#D6D3D1',
          400: '#A8A29E',
          300: '#78716C',
          200: '#57534E',
          100: '#292524',
        },
        panel: {
          DEFAULT: '#FFFFFF',
          elevated: '#FAFAF9',
          border: '#E7E5E4',
          hover: '#F5F5F4',
        },
        brand: {
          primary: '#E8773A',
          primaryHover: '#D4682E',
          cyan: '#0D9488',
          ai: '#F59E0B',
          healthy: '#16A34A',
          healthyLight: 'rgba(22, 163, 74, 0.10)',
          warning: '#EAB308',
          warningLight: 'rgba(234, 179, 8, 0.10)',
          critical: '#DC2626',
          criticalLight: 'rgba(220, 38, 38, 0.10)',
          neutral: '#78716C',
          orange: '#E8773A',
          orangeLight: 'rgba(232, 119, 58, 0.10)',
          orangeGlow: 'rgba(232, 119, 58, 0.15)',
          teal: '#0D9488',
          tealLight: 'rgba(13, 148, 136, 0.10)',
        }
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Menlo', 'Monaco', 'Consolas', 'Courier New', 'monospace'],
      },
      boxShadow: {
        'glow-primary': '0 4px 24px -6px rgba(232, 119, 58, 0.25)',
        'glow-orange': '0 4px 24px -6px rgba(232, 119, 58, 0.20)',
        'glow-ai': '0 4px 24px -6px rgba(245, 158, 11, 0.20)',
        'glow-critical': '0 4px 24px -6px rgba(220, 38, 38, 0.20)',
        'glow-soft': '0 4px 40px -10px rgba(232, 119, 58, 0.12)',
        'card': '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)',
        'card-hover': '0 2px 8px rgba(0,0,0,0.08), 0 8px 32px rgba(0,0,0,0.06)',
        'elevated': '0 4px 24px rgba(0,0,0,0.06)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px -5px rgba(232, 119, 58, 0.15)' },
          '50%': { boxShadow: '0 0 35px -5px rgba(232, 119, 58, 0.30)' },
        },
      }
    },
  },
  plugins: [],
}
