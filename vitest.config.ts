import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * 双 project（02 §2.1）：
 * - `domain`：node 环境，领域层 + infra 的纯逻辑测试（R5 可测性红线）；
 * - `ui`：jsdom 环境，表现层组件测试（Testing Library）。
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        test: {
          name: 'domain',
          environment: 'node',
          include: ['src/domain/**/*.test.ts', 'src/infra/**/*.test.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: [
            'src/*.test.{ts,tsx}',
            'src/pages/**/*.test.{ts,tsx}',
            'src/components/**/*.test.{ts,tsx}',
            'src/usecases/**/*.test.{ts,tsx}',
            'src/stores/**/*.test.{ts,tsx}',
          ],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
});
