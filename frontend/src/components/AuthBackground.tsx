import React from "react";
import { ImageBackground, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const BG = require("@/assets/images/garba-bg.jpg");

// Full-screen cinematic Garba backdrop with a dark indigo gradient overlay
// so foreground form fields, logo and buttons stay crisp and readable.
export default function AuthBackground({ children }: { children: React.ReactNode }) {
  return (
    <ImageBackground source={BG} style={styles.bg} resizeMode="cover">
      <LinearGradient
        colors={[
          "rgba(23,19,52,0.55)",
          "rgba(19,15,44,0.78)",
          "rgba(10,7,26,0.95)",
        ]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "#0A071A" },
});
