/* global jest */
/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
)
jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
}))
