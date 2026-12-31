import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['lib/**/*.test.ts'],
    // The default 5s failed tests that read the whole codebase or every question
    // when the computer was busy. They take a second or two on their own.
    testTimeout: 30_000,
  },
})
