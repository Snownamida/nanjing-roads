import { defineConfig } from 'vitest/config';

// Relative base: the site is served from https://snownamida.github.io/nanjing-roads/ (and works from any sub-path).
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: { input: { main: 'index.html', print: 'print.html' } },   // paths relative to the project root
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
