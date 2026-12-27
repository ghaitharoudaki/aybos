import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    globalSetup: './tests/createTemplateDatabase.ts',
    include: ['tests/**/*.test.ts'],
    coverage: { include: ['src/**'], exclude: ['src/server.ts', 'src/database/setupDatabase.ts'] },
  },
})
