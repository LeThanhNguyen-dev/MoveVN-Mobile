import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { AuthStackParamList, ExploreStackParamList } from "./types";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/useTheme";
import GuestNavigator from "./GuestNavigator";
import SupportCenterScreen from "@/features/app/screens/SupportCenterScreen";
import ForgotPasswordScreen from "@/features/auth/screens/ForgotPasswordScreen";
import LoginScreen from "@/features/auth/screens/LoginScreen";
import OwnerRegisterScreen from "@/features/auth/screens/OwnerRegisterScreen";
import RegisterScreen from "@/features/auth/screens/RegisterScreen";
import ResetPasswordScreen from "@/features/auth/screens/ResetPasswordScreen";
import VerifyEmailScreen from "@/features/auth/screens/VerifyEmailScreen";
import PolicyListScreen from "@/features/cms/screens/PolicyListScreen";

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator({ onBookingRequested }: {
  onBookingRequested?: (params: ExploreStackParamList["CreateBooking"] | null) => void;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  return <Stack.Navigator initialRouteName="Guest" screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: theme.background } }}>
    <Stack.Screen name="Guest" listeners={{ focus: () => onBookingRequested?.(null) }}>
      {({ navigation }) => <GuestNavigator
        onLogin={(notice) => navigation.navigate("Login", notice ? { notice } : undefined)}
        onRegister={() => navigation.navigate("Register")}
        onSupport={() => navigation.navigate("Support")}
        onPolicies={() => navigation.navigate("Policies")}
        onBook={(params) => {
          onBookingRequested?.(params);
          navigation.navigate("Login", { notice: t("mobile:guest.bookingLogin") });
        }}
      />}
    </Stack.Screen>
    <Stack.Screen component={LoginScreen} name="Login" />
    <Stack.Screen component={RegisterScreen} name="Register" />
    <Stack.Screen component={OwnerRegisterScreen} name="OwnerRegister" />
    <Stack.Screen component={ForgotPasswordScreen} name="ForgotPassword" />
    <Stack.Screen component={ResetPasswordScreen} name="ResetPassword" />
    <Stack.Screen component={VerifyEmailScreen} name="VerifyEmail" />
    <Stack.Screen name="Support">
      {({ navigation }) => <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
        <SupportCenterScreen
          onBack={() => navigation.goBack()}
          onBecomeOwner={() => navigation.navigate("OwnerRegister")}
          onRequireLogin={() => navigation.navigate("Login", { notice: t("mobile:guest.supportLogin") })}
        />
      </SafeAreaView>}
    </Stack.Screen>
    <Stack.Screen name="Policies">
      {({ navigation, route }) => (
        <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}><PolicyListScreen
          initialSlug={route.params?.slug}
          onBack={() => {
            if (navigation.canGoBack()) navigation.goBack();
          }}
        /></SafeAreaView>
      )}
    </Stack.Screen>
  </Stack.Navigator>;
}
