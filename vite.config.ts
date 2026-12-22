import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs, so the build runs from any sub-path (itch.io, GitHub Pages…).
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
});
