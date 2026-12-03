/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#f4efe4',
          light: '#fbf8f1',
          deep: '#e9dfcd',
          line: '#d8cbb5',
        },
        ink: {
          DEFAULT: '#24211c',
          soft: '#5f574a',
          faint: '#918674',
        },
        cinnabar: {
          DEFAULT: '#a63b2c',
          deep: '#873023',
          soft: '#f3e1dc',
        },
        jade: {
          DEFAULT: '#3e6b58',
          soft: '#e2ece6',
        },
        amber: {
          DEFAULT: '#a9782f',
          soft: '#f3e8d4',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'system-ui',
          'sans-serif',
        ],
        serif: [
          '"Songti SC"',
          '"STSong"',
          '"Noto Serif SC"',
          '"SimSun"',
          'serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(52, 42, 28, 0.04), 0 12px 32px -20px rgba(52, 42, 28, 0.35)',
        lift: '0 18px 42px -24px rgba(52, 42, 28, 0.45)',
        seal: '0 6px 16px -8px rgba(135, 48, 35, 0.55)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'sheet-up': {
          '0%': { opacity: '0', transform: 'translateY(28px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'soft-pulse': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.55', transform: 'scale(0.94)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 360ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 220ms ease-out both',
        'sheet-up': 'sheet-up 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'soft-pulse': 'soft-pulse 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
