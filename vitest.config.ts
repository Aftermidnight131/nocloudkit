import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __NOCLOUDKIT_TEST_HOOKS__: 'false' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
