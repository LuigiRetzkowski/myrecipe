import { defineConfig } from 'vitest/config'

// Unit tests only: pure helpers under lib/ and the parsing code that sits
// between Claude responses and the UI. No DOM, no network, no database.
export default defineConfig({
  resolve: {
    tsconfigPaths: true, // honours "@/*" from tsconfig.json
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
