import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    watch: false,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.spec.ts'],
    passWithNoTests: true,
  },
});
