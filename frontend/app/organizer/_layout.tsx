import React from "react";
import { Stack } from "expo-router";
import { colors } from "@/src/theme";

export default function OrganizerLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="events" options={{ presentation: "card" }} />
      <Stack.Screen name="attendees" options={{ presentation: "card" }} />
    </Stack>
  );
}
