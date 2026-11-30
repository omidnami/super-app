import { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useTheme } from '@superapp/theme'
import type { BottomSheetProps, ConfirmDialogProps, ModalProps } from '../src/types'
import { Button } from './primitives'

function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReducedMotion(enabled)
      })
      .catch(() => undefined)

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (active) setReducedMotion(enabled)
    })

    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  return reducedMotion
}

export function ModalView({ visible, onClose, title, children }: ModalProps) {
  const { tokens } = useTheme()
  const reducedMotion = useReducedMotion()
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
      onAccessibilityEscape={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: tokens.color.overlay }]}>
        <Pressable accessible={false} style={styles.backdropPressable} onPress={onClose} />
        <View
          accessibilityRole="dialog"
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[
            styles.modal,
            { backgroundColor: tokens.color.surface, borderRadius: tokens.radius.xl },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: tokens.color.border }]}>
            <Text style={[styles.title, { color: tokens.color.textPrimary }]}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بستن"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={{ color: tokens.color.textTertiary }} aria-hidden>
                ×
              </Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  )
}

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  maxHeight = '85%',
}: BottomSheetProps) {
  const { tokens } = useTheme()
  const reducedMotion = useReducedMotion()
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
      onAccessibilityEscape={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: tokens.color.overlay }]}>
        <Pressable accessible={false} style={styles.backdropPressable} onPress={onClose} />
        <View
          accessibilityRole="dialog"
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[
            styles.sheet,
            {
              backgroundColor: tokens.color.surface,
              borderTopLeftRadius: tokens.radius.xl,
              borderTopRightRadius: tokens.radius.xl,
              maxHeight,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: tokens.color.borderStrong }]} />
          <View style={[styles.header, { borderBottomColor: tokens.color.border }]}>
            <Text style={[styles.title, { color: tokens.color.textPrimary }]}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بستن"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={{ color: tokens.color.textTertiary }} aria-hidden>
                ×
              </Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  )
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  onConfirm,
  onCancel,
  destructive,
}: ConfirmDialogProps) {
  const { tokens } = useTheme()
  return (
    <ModalView visible={visible} onClose={onCancel} title={title}>
      <Text style={{ color: tokens.color.textSecondary }}>{message}</Text>
      <View style={styles.actions}>
        <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
        <Button
          label={confirmLabel}
          variant={destructive ? 'danger' : 'primary'}
          onPress={onConfirm}
        />
      </View>
    </ModalView>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  backdropPressable: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  modal: { maxHeight: '85%', overflow: 'hidden' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  handle: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 8 },
  header: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 16, fontWeight: '700' },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
})
