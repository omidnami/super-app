import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native'

export const persianFont = {
  regular: 'Vazirmatn',
  medium: 'Vazirmatn-Medium',
  semibold: 'Vazirmatn-SemiBold',
  bold: 'Vazirmatn-Bold',
  extraBold: 'Vazirmatn-ExtraBold',
} as const

function numericWeight(weight: TextStyle['fontWeight']): number {
  if (weight === 'bold') return 700
  if (weight === 'normal') return 400
  const numeric = Number(weight)
  return Number.isFinite(numeric) ? numeric : 400
}

function resolveFontFamily(style: StyleProp<TextStyle>): string {
  const flattened = StyleSheet.flatten(style) ?? {}
  const family = flattened.fontFamily
  if (family && family !== 'System' && family !== persianFont.regular) return family
  const weight = numericWeight(flattened.fontWeight)
  if (weight >= 800) return persianFont.extraBold
  if (weight >= 700) return persianFont.bold
  if (weight >= 600) return persianFont.semibold
  if (weight >= 500) return persianFont.medium
  return persianFont.regular
}

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[style, { fontFamily: resolveFontFamily(style) }]} />
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <NativeTextInput {...props} style={[style, { fontFamily: resolveFontFamily(style) }]} />
}
