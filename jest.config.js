/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'node',
  setupFilesAfterSetup: ['<rootDir>/tests/setup.ts'],
  // Note: Jest config uses 'setupFilesAfterSetup' which is deprecated;
  // if using setupFilesAfterSetup in future, use 'setupFiles' instead.
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  testMatch: [
    '<rootDir>/tests/**/*.test.{ts,tsx}',
    '<rootDir>/**/*.test.{ts,tsx}',
  ],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  collectCoverageFrom: [
    'lib/**/*.{ts,tsx}',
    'components/**/*.{ts,tsx}',
    'hooks/**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/node_modules/**',
  ],
};

module.exports = config;
