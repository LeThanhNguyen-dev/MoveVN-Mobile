import { createNativeStackNavigator } from "@react-navigation/native-stack";
import ChatListScreen from "@/features/chat/screens/ChatListScreen";
import ChatRoomScreen from "@/features/chat/screens/ChatRoomScreen";
import TripsNavigator from "./TripsNavigator";
import OwnerBookingsNavigator from "./OwnerBookingsNavigator";
import { useTheme } from "@/theme/useTheme";
import { useEffect, useRef } from "react";

type ChatStack = {
  ChatList: undefined;
  ChatRoom: { roomId: string };
  ChatBooking: { bookingId: number };
};
const Stack = createNativeStackNavigator<ChatStack>();

function ChatListEntry({ initialRoomId, onConsumed, onOpen }: { initialRoomId?: string; onConsumed?: () => void; onOpen: (roomId: string) => void }) {
  const opened = useRef(false);
  useEffect(() => {
    if (initialRoomId && !opened.current) { opened.current = true; onOpen(initialRoomId); onConsumed?.(); }
  }, [initialRoomId, onConsumed, onOpen]);
  return <ChatListScreen onOpen={onOpen} />;
}

export default function ChatNavigator({
  owner = false,
  onRouteChange,
  onOpenUserProfile,
  initialRoomId,
  onConsumedInitialRoom,
}: {
  owner?: boolean;
  onRouteChange: (route: string) => void;
  onOpenUserProfile?: (userId: number) => void;
  initialRoomId?: string;
  onConsumedInitialRoom?: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
      screenListeners={({ route }) => ({
        focus: () => onRouteChange(route.name),
      })}
    >
      <Stack.Screen name="ChatList">
        {({ navigation }) => (
          <ChatListEntry initialRoomId={initialRoomId} onConsumed={onConsumedInitialRoom}
            onOpen={(roomId) => navigation.navigate("ChatRoom", { roomId })}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ChatRoom">
        {({ route, navigation }) => (
          <ChatRoomScreen
            roomId={route.params.roomId}
            onBack={() => navigation.goBack()}
            onBookingPress={(bookingId) =>
              navigation.navigate("ChatBooking", { bookingId })
            }
            onOpenUserProfile={onOpenUserProfile}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ChatBooking">
        {({ route }) =>
          owner ? (
            <OwnerBookingsNavigator pendingBookingId={route.params.bookingId} onOpenUserProfile={onOpenUserProfile} />
          ) : (
            <TripsNavigator
              pendingBookingId={route.params.bookingId}
              onConsumedPending={() => undefined}
              onOpenUserProfile={onOpenUserProfile}
            />
          )
        }
      </Stack.Screen>
    </Stack.Navigator>
  );
}
