import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig } from 'vite';

// base 由部署环境注入（GitHub Pages 子路径必须），本地开发保持 '/'。
const base = process.env.BASE_PATH ?? '/';
// ANALYZE=1 pnpm build → dist/stats.html，用于 §11.2 首屏 JS 预算核对。
const analyze = process.env.ANALYZE === '1';

export default defineConfig({
  base,
  plugins: [
    react(),
    ...(analyze
      ? [visualizer({ filename: 'dist/stats.html', gzipSize: true, brotliSize: true })]
      : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    // 模型与 pdf.js worker 体积较大，主包预算在 T25 用 visualizer 核对，不在这里误报。
    chunkSizeWarningLimit: 1024,
  },
  worker: {
    format: 'es',
  },
});
