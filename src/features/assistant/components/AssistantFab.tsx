import { Pressable, AssistantLocaleProvider, useAssistantLanguagePreference } from "../assistantLocale";
import { useMemo, useRef } from "react";
import { Animated, Dimensions, KeyboardAvoidingView, Modal, PanResponder, Platform, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";

import type { AssistantTheme as Theme } from "../assistantTheme";
import { useAssistantTheme as useTheme } from "../assistantTheme";
import AssistantScreen, { type QuickBookParams } from "@/features/assistant/screens/AssistantScreen";
import { useAssistantUi } from "@/features/assistant/useAssistantUi";

import AssistantMascot from "./AssistantMascot";

const FAB_SIZE = 56;
const DEFAULT_RIGHT = 18;
const DEFAULT_BOTTOM = 96;
const MARGIN = 8;
const DRAG_THRESHOLD = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

// Giới hạn kéo để nút luôn nằm gọn trong màn hình (tính theo vị trí mặc định).
function dragBounds() {
  const { width: W, height: H } = Dimensions.get("window");
  const x0 = W - DEFAULT_RIGHT - FAB_SIZE;
  const y0 = H - DEFAULT_BOTTOM - FAB_SIZE;
  return {
    minX: MARGIN - x0,
    maxX: DEFAULT_RIGHT - MARGIN,
    minY: MARGIN - y0,
    maxY: DEFAULT_BOTTOM - MARGIN,
  };
}

// Nút tròn nổi mở khung trợ lý bên trong vùng an toàn của modal.
// Mọi điều hướng xe/booking do parent truyền vào.
// - Kéo-thả tự do tới bất kỳ chỗ nào trên màn hình (vị trí giữ trong phiên).
// - Nút X để ẩn hẳn nút nổi (đỡ che giao diện); mở lại từ "Chatbot MoveVN".
export default function AssistantFab({
  onViewVehicle,
  onViewBooking,
  onQuickBook,
  onBookingConfirmed,
}: {
  onViewVehicle?: (vehicleId: number) => void;
  onViewBooking?: (bookingId: number) => void;
  onQuickBook?: (params: QuickBookParams) => void;
  onBookingConfirmed?: (bookingId: number) => void;
}) {
  const [locale] = useAssistantLanguagePreference();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const chatOpen = useAssistantUi((state) => state.chatOpen);
  const setChatOpen = useAssistantUi((state) => state.setChatOpen);
  const fabHidden = useAssistantUi((state) => state.fabHidden);
  const setFabHidden = useAssistantUi((state) => state.setFabHidden);
  const setFabPos = useAssistantUi((state) => state.setFabPos);

  const committed = useRef(useAssistantUi.getState().fabPos ?? { x: 0, y: 0 });
  const pan = useRef(new Animated.ValueXY(committed.current)).current;
  const dragStart = useRef({ x: 0, y: 0 });
  const pressScale = useRef(new Animated.Value(1)).current;

  const responder = useRef(
    PanResponder.create({
      // Không cướp touch lúc chạm — để bấm mở chat / bấm X vẫn nhạy.
      // Chỉ thành responder khi rê đủ xa (kéo-thả).
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > DRAG_THRESHOLD || Math.abs(gesture.dy) > DRAG_THRESHOLD,
      onPanResponderGrant: () => {
        dragStart.current = { ...committed.current };
      },
      onPanResponderMove: (_, gesture) => {
        const bounds = dragBounds();
        const next = {
          x: clamp(dragStart.current.x + gesture.dx, bounds.minX, bounds.maxX),
          y: clamp(dragStart.current.y + gesture.dy, bounds.minY, bounds.maxY),
        };
        committed.current = next;
        pan.setValue(next);
      },
      onPanResponderRelease: () => {
        setFabPos({ ...committed.current });
      },
      onPanResponderTerminate: () => {
        setFabPos({ ...committed.current });
      },
    }),
  ).current;

  return (
    <AssistantLocaleProvider locale={locale}>
      {!fabHidden ? (
        <Animated.View
          style={[styles.fabWrap, { transform: pan.getTranslateTransform() }]}
          {...responder.panHandlers}
        >
          <Animated.View style={{ transform: [{ scale: pressScale }] }}>
            <Pressable
              accessibilityLabel="Mở trợ lý MoveVN"
              accessibilityRole="button"
              onPress={() => setChatOpen(true)}
              onPressIn={() => Animated.spring(pressScale, { toValue: 0.9, useNativeDriver: true, speed: 40, bounciness: 0 }).start()}
              onPressOut={() => Animated.spring(pressScale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 10 }).start()}
              style={styles.fab}
            >
              <AssistantMascot size={48} mood="wink" animated={!chatOpen} />
            </Pressable>
          </Animated.View>
          <Pressable
            accessibilityLabel="Ẩn trợ lý MoveVN"
            accessibilityRole="button"
            onPress={() => setFabHidden(true)}
            style={styles.dismiss}
          >
            <X color="#fff" size={12} strokeWidth={3} />
          </Pressable>
        </Animated.View>
      ) : null}
      <Modal
        visible={chatOpen}
        transparent
        presentationStyle="overFullScreen"
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setChatOpen(false)}
      >
        {/* Modal là một native root riêng, cần đo lại safe area tại đây. */}
        <SafeAreaProvider>
          <View style={styles.modal}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng trợ lý MoveVN"
              onPress={() => setChatOpen(false)}
              style={StyleSheet.absoluteFill}
            />
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.keyboardAvoiding}
            >
              <SafeAreaView edges={["top", "bottom", "left", "right"]} style={styles.sheetArea} pointerEvents="box-none">
                <View style={styles.sheet}>
                  <AssistantScreen
                    onBack={() => setChatOpen(false)}
                    onViewVehicle={onViewVehicle ? id => { setChatOpen(false); onViewVehicle(id); } : undefined}
                    onViewBooking={onViewBooking ? id => { setChatOpen(false); onViewBooking(id); } : undefined}
                    onQuickBook={onQuickBook ? (params) => {
                      setChatOpen(false);
                      onQuickBook(params);
                    } : undefined}
                    onBookingConfirmed={onBookingConfirmed ? (bookingId) => {
                      setChatOpen(false);
                      onBookingConfirmed(bookingId);
                    } : undefined}
                  />
                </View>
              </SafeAreaView>
            </KeyboardAvoidingView>
          </View>
        </SafeAreaProvider>
      </Modal>
    </AssistantLocaleProvider>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fabWrap: {
      position: "absolute",
      right: DEFAULT_RIGHT,
      bottom: DEFAULT_BOTTOM,
      width: FAB_SIZE,
      height: FAB_SIZE,
      zIndex: 60,
    },
    fab: {
      width: FAB_SIZE,
      height: FAB_SIZE,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: theme.brandBorder,
      backgroundColor: theme.launcher,
      alignItems: "center",
      justifyContent: "center",
      elevation: 6,
      shadowColor: theme.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    dismiss: {
      position: "absolute",
      top: -8,
      right: -8,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    modal: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.35)" },
    keyboardAvoiding: { flex: 1 },
    sheetArea: {
      flex: 1,
      justifyContent: "flex-end",
      alignItems: "center",
      padding: 8,
    },
    sheet: {
      width: "100%",
      maxWidth: 560,
      height: "90%",
      minHeight: 0,
      borderRadius: 26,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.background,
      overflow: "hidden",
    },
  });
