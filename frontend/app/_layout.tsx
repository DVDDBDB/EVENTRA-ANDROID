import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, LogBox, Text } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { ToastProvider } from "@/src/components/Toast";
import AnimatedSplash from "@/src/components/AnimatedSplash";
import { storage } from "@/src/utils/storage";
import { colors, fonts } from "@/src/theme";

LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30000 } },
});

function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === "login" || segments[0] === "signup";
    const inOrganizer = segments[0] === "organizer";
    const isOrganizer = user?.role === "organizer";
    if (!user && !inAuth) {
      router.replace("/login");
    } else if (user && inAuth) {
      router.replace(isOrganizer ? "/organizer" : "/(tabs)");
    } else if (user && isOrganizer && !inOrganizer) {
      router.replace("/organizer");
    } else if (user && !isOrganizer && inOrganizer) {
      router.replace("/(tabs)");
    }
  }, [user, loading, segments, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.brand} />
        <Text style={{ marginTop: 16, fontFamily: fonts.headingBold, fontSize: 20, color: colors.onSurface }}>
          EventVexa
        </Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" options={{ presentation: "card" }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="organizer" />
      <Stack.Screen name="event/[id]" options={{ presentation: "card" }} />
      <Stack.Screen name="booking/[id]" options={{ presentation: "card" }} />
      <Stack.Screen name="assistant" options={{ presentation: "card" }} />
      <Stack.Screen name="saved" options={{ presentation: "card" }} />
      <Stack.Screen name="payments" options={{ presentation: "card" }} />
      <Stack.Screen name="profile/edit" options={{ presentation: "card" }} />
      <Stack.Screen name="confirmation/[id]" options={{ presentation: "card", gestureEnabled: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [splashDone, setSplashDone] = useState(false);
  // Full intro only on the first launch each day; shorter replay for repeat opens.
  const [splashMode, setSplashMode] = useState<"full" | "short" | null>(null);
  const [fontsLoaded] = useFonts({
    "ClashDisplay-Regular": require("../assets/fonts/ClashDisplay-Regular.ttf"),
    "ClashDisplay-Medium": require("../assets/fonts/ClashDisplay-Medium.ttf"),
    "ClashDisplay-Semibold": require("../assets/fonts/ClashDisplay-Semibold.ttf"),
    "ClashDisplay-Bold": require("../assets/fonts/ClashDisplay-Bold.ttf"),
    "Satoshi-Regular": require("../assets/fonts/Satoshi-Regular.ttf"),
    "Satoshi-Medium": require("../assets/fonts/Satoshi-Medium.ttf"),
    "Satoshi-Bold": require("../assets/fonts/Satoshi-Bold.ttf"),
    "Satoshi-Black": require("../assets/fonts/Satoshi-Black.ttf"),
    "Fraunces-Regular": require("../assets/fonts/Fraunces-400.ttf"),
    "Fraunces-Medium": require("../assets/fonts/Fraunces-500.ttf"),
    "Fraunces-Semibold": require("../assets/fonts/Fraunces-600.ttf"),
    "Fraunces-Bold": require("../assets/fonts/Fraunces-700.ttf"),
  });

  useEffect(() => {
    if (!fontsLoaded) return;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const last = await storage.getItem<string>("ev_splash_day", "");
      setSplashMode(last === today ? "short" : "full");
      if (last !== today) storage.setItem("ev_splash_day", today);
    })();
  }, [fontsLoaded]);

  useEffect(() => {
    if (fontsLoaded && splashMode !== null) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, splashMode]);

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: "#FFFFFF" }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                <AuthGate />
                {splashMode !== null && !splashDone && (
                  <AnimatedSplash mode={splashMode} onFinish={() => setSplashDone(true)} />
                )}
              </ToastProvider>
            </AuthProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
