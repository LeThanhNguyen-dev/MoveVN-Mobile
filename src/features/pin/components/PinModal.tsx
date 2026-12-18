import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/useTheme";

export default function PinModal({ visible, onClose, footer, children }: {
  visible: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { theme } = useTheme();

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: theme.overlay }]}>
        <SafeAreaProvider>
          <SafeAreaView style={styles.overlay}>
            <View accessibilityViewIsModal style={[styles.card, { borderColor: theme.border, backgroundColor: theme.surface }]}>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={[styles.content, footer ? styles.contentWithFooter : undefined]}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  card: { width: "100%", maxWidth: 360, flexShrink: 1, borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: 20, gap: 12 },
  contentWithFooter: { paddingBottom: 12 },
  footer: { paddingHorizontal: 20, paddingBottom: 16 },
});
