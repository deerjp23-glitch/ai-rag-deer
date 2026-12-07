import type { Config } from 'tailwindcss';

// 语义色 token 由 T16 在 globals.css 中定义并在此扩展；T00 只保证插件链可用。
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
} satisfies Config;
