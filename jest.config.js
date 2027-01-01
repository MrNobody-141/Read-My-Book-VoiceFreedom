module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['<rootDir>/__tests__/**/*.test.{js,jsx,ts,tsx}'],
  testPathIgnorePatterns: ['/node_modules/', '/RMB/'],
  moduleNameMapper: {
    '^@react-native-documents/picker$': '<rootDir>/__mocks__/@react-native-documents/picker.ts',
    '^@op-engineering/op-sqlite$': '<rootDir>/__mocks__/@op-engineering/op-sqlite.ts',
  },
};
