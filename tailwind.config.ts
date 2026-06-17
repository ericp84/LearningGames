import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'neon-green': '#00ff88',
        'neon-blue': '#00aaff',
        'neon-red': '#ff3355',
        'neon-yellow': '#ffcc00',
        'neon-purple': '#aa44ff',
        'neon-cyan': '#00ffee',
        'bg-dark': '#050510',
        'bg-card': '#0a0a1e',
        'bg-terminal': '#060616',
        'bg-panel': '#080818',
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Courier New', 'monospace'],
      },
      animation: {
        'glitch': 'glitch 0.3s infinite',
        'blink': 'blink 1s step-end infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'slide-up': 'slideUp 0.4s ease-out',
        'shake': 'shake 0.5s ease-in-out',
        'flicker': 'flicker 0.15s infinite',
        'scanline': 'scanline 8s linear infinite',
        'type': 'typing 0.5s steps(30, end)',
      },
      keyframes: {
        glitch: {
          '0%': { transform: 'translate(0)' },
          '20%': { transform: 'translate(-2px, 2px)' },
          '40%': { transform: 'translate(-2px, -2px)' },
          '60%': { transform: 'translate(2px, 2px)' },
          '80%': { transform: 'translate(2px, -2px)' },
          '100%': { transform: 'translate(0)' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
        slideUp: {
          'from': { transform: 'translateY(20px)', opacity: '0' },
          'to': { transform: 'translateY(0)', opacity: '1' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-6px)' },
          '20%, 40%, 60%, 80%': { transform: 'translateX(6px)' },
        },
        flicker: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.85' },
          '75%': { opacity: '0.95' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        typing: {
          'from': { width: '0' },
          'to': { width: '100%' },
        },
      },
      boxShadow: {
        'neon-green': '0 0 10px rgba(0,255,136,0.5), 0 0 30px rgba(0,255,136,0.2)',
        'neon-blue': '0 0 10px rgba(0,170,255,0.5), 0 0 30px rgba(0,170,255,0.2)',
        'neon-red': '0 0 10px rgba(255,51,85,0.5), 0 0 30px rgba(255,51,85,0.2)',
        'neon-yellow': '0 0 10px rgba(255,204,0,0.5), 0 0 30px rgba(255,204,0,0.2)',
        'neon-purple': '0 0 10px rgba(170,68,255,0.5), 0 0 30px rgba(170,68,255,0.2)',
      },
    },
  },
  plugins: [],
}

export default config
