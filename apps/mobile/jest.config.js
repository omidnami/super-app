const jestExpoPreset = require('jest-expo/jest-preset')

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: jestExpoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('|expo|', '|expo|@noble|lucide-react-native|react-native-svg|'),
  ),
  testMatch: ['**/?(*.)+(spec|test).[jt]s?(x)'],
  moduleNameMapper: {
    '^lucide-react-native/icons/(.*)$':
      '<rootDir>/../../node_modules/lucide-react-native/dist/cjs/icons/$1.js',
    '^lucide-react-native$':
      '<rootDir>/../../node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    '^react-native/unstable-internals-do-not-use$':
      '<rootDir>/../../node_modules/react-native/src/unstable-internals-do-not-use.js',
  },
}
