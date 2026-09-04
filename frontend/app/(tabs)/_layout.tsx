import React from "react";
import { Platform } from "react-native";
import { Tabs } from "expo-router";
import {
  MagnifyingGlass,
  Sparkle,
  Ticket,
  User,
} from "phosphor-react-native";
import { colors, fonts } from "@/src/theme";

const isIOS26 =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

function ClassicTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          ...(Platform.OS === "web" ? { height: 64 } : {}),
        },
        tabBarItemStyle: { alignSelf: "center" },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Discover",
          tabBarIcon: ({ color }) => <MagnifyingGlass size={24} color={color} weight="bold" />,
        }}
      />
      <Tabs.Screen
        name="assistant"
        options={{
          title: "Ask AI",
          tabBarIcon: ({ color }) => <Sparkle size={24} color={color} weight="fill" />,
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: "Tickets",
          tabBarIcon: ({ color }) => <Ticket size={24} color={color} weight="bold" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <User size={24} color={color} weight="bold" />,
        }}
      />
    </Tabs>
  );
}

function NativeTabsLayout() {
  const {
    NativeTabs,
    Icon,
    Label,
  } = require("expo-router/unstable-native-tabs");
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf="magnifyingglass" />
        <Label>Discover</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="assistant">
        <Icon sf="sparkles" />
        <Label>Ask AI</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tickets">
        <Icon sf="ticket" />
        <Label>Tickets</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf="person" />
        <Label>Profile</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

export default function TabLayout() {
  return isIOS26 ? <NativeTabsLayout /> : <ClassicTabs />;
}
