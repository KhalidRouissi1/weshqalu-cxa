import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Tabuk basalt — the volcanic harrat. Dark surfaces.
        basalt: {
          DEFAULT: '#0E1613',
          raised: '#16221D',
          edge: '#24322B',
        },
        // The official Saudi flag green, not Tailwind emerald.
        saudi: {
          DEFAULT: '#006C35',
          deep: '#00542A',
          lift: '#2FA96B',
          wash: '#E4EFE8',
        },
        // Mineral limestone paper, cool-cast.
        paper: {
          DEFAULT: '#E9EBE5',
          lift: '#F7F8F5',
          sunk: '#DFE2DA',
        },
        ink: {
          DEFAULT: '#1A241F',
          muted: '#55625A',
          faint: '#66716B',
        },
        line: {
          DEFAULT: '#D3D9CE',
          strong: '#BFC7B9',
        },
        // Signal colors — used for meaning, never decoration.
        sandstone: {
          DEFAULT: '#A8321C',
          wash: '#F6E7E3',
        },
        amber: {
          DEFAULT: '#8A5E0A',
          wash: '#F7EEDC',
        },
        water: {
          DEFAULT: '#1F6E86',
          wash: '#E2EDF1',
        },
      },
      fontFamily: {
        kufi: ['"Reem Kufi"', 'system-ui', 'sans-serif'],
        body: ['"Readex Pro"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '5px',
        sm: '3px',
        md: '5px',
        lg: '8px',
        xl: '10px',
      },
      boxShadow: {
        panel: '0 1px 2px rgba(14, 22, 19, 0.04), 0 8px 24px -12px rgba(14, 22, 19, 0.10)',
        lifted: '0 2px 4px rgba(14, 22, 19, 0.05), 0 18px 44px -20px rgba(14, 22, 19, 0.22)',
        inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
      },
      letterSpacing: {
        label: '0.14em',
      },
      keyframes: {
        'rail-draw': {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        'node-in': {
          from: { opacity: '0', transform: 'scale(0.4)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'rise': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'listen': {
          '0%, 100%': { transform: 'scaleY(0.35)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
      animation: {
        'rail-draw': 'rail-draw 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'node-in': 'node-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'rise': 'rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [],
}

export default config
