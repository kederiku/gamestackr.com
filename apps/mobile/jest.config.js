/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  transformIgnorePatterns: [
    "node_modules/(?!(jest-)?react-native|@react-native|@react-navigation|expo(nent)?|@expo(nent)?/.*|expo-modules-core|expo-router|@unimodules/.*|nativewind|react-native-css-interop)",
  ],
  testPathIgnorePatterns: [
    "/node_modules/",
    // Utilitaires partagés — helpers, pas des suites de tests.
    "<rootDir>/__tests__/test-utils.tsx",
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@gamestackr/api-types$": "<rootDir>/../../packages/api-types/src",
  },
};
