import React, { useEffect, useRef } from "react";
import { View, Text, Animated, StyleSheet, Platform, Easing } from "react-native";
import { Ticket, MusicNotes } from "phosphor-react-native";
import BrandMark from "@/src/components/BrandMark";

// Brand splash is intentionally a fixed white screen (identical in light & dark),
// so these colors are literals rather than theme tokens.
const SPLASH_BG = "#FFFFFF";
const SILHOUETTE = "#171334";
const WORDMARK = "#171334";
const TAGLINE = "#8A8AA3";

const useNative = Platform.OS !== "web";

/**
 * Animated launch splash: EV icon fades in + scales up, "EventVexa" slides up,
 * subtle event-ticket / music-note silhouettes float in the corners, and the
 * whole white screen fades out (500ms) to reveal the dark indigo login below.
 */
export default function AnimatedSplash({ onFinish, mode = "full" }: { onFinish: () => void; mode?: "full" | "short" }) {
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.8)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textY = useRef(new Animated.Value(22)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const short = mode === "short";
    Animated.sequence([
      // 1) Icon fades in + scales 0.8 → 1
      Animated.parallel([
        Animated.timing(iconOpacity, { toValue: 1, duration: short ? 220 : 500, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
        short
          ? Animated.timing(iconScale, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: useNative })
          : Animated.spring(iconScale, { toValue: 1, friction: 6, tension: 60, useNativeDriver: useNative }),
      ]),
      // 2) Wordmark slides up from under the icon
      Animated.parallel([
        Animated.timing(textOpacity, { toValue: 1, duration: short ? 200 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
        Animated.timing(textY, { toValue: 0, duration: short ? 200 : 460, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
      ]),
      // 3) Hold, then fade the whole white screen out
      Animated.delay(short ? 120 : 550),
      Animated.timing(screenOpacity, { toValue: 0, duration: short ? 320 : 500, easing: Easing.inOut(Easing.ease), useNativeDriver: useNative }),
    ]).start(({ finished }) => {
      if (finished) onFinish();
    });
  }, [iconOpacity, iconScale, textOpacity, textY, screenOpacity, onFinish, mode]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: screenOpacity }]} pointerEvents="none">
      {/* Corner silhouettes */}
      <View style={[styles.silhouette, { top: -18, left: -20, transform: [{ rotate: "-18deg" }] }]}>
        <Ticket size={150} color={SILHOUETTE} weight="fill" />
      </View>
      <View style={[styles.silhouette, { top: 40, right: -22, transform: [{ rotate: "16deg" }] }]}>
        <MusicNotes size={130} color={SILHOUETTE} weight="fill" />
      </View>
      <View style={[styles.silhouette, { bottom: 80, left: -18, transform: [{ rotate: "12deg" }] }]}>
        <MusicNotes size={120} color={SILHOUETTE} weight="fill" />
      </View>
      <View style={[styles.silhouette, { bottom: -20, right: -18, transform: [{ rotate: "-14deg" }] }]}>
        <Ticket size={160} color={SILHOUETTE} weight="fill" />
      </View>

      {/* Center brand lockup */}
      <View style={styles.center}>
        <Animated.View style={{ opacity: iconOpacity, transform: [{ scale: iconScale }] }}>
          <BrandMark variant="mark" height={96} />
        </Animated.View>
        <Animated.Text style={[styles.wordmark, { opacity: textOpacity, transform: [{ translateY: textY }] }]}>
          EventVexa
        </Animated.Text>
      </View>

      {/* Tagline */}
      <Animated.Text style={[styles.tagline, { opacity: textOpacity }]}>The Apex of Event Discovery</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: SPLASH_BG, alignItems: "center", justifyContent: "center" },
  silhouette: { position: "absolute", opacity: 0.06 },
  center: { alignItems: "center" },
  wordmark: { marginTop: 18, fontFamily: "ClashDisplay-Bold", fontSize: 34, letterSpacing: 0.5, color: WORDMARK },
  tagline: {
    position: "absolute",
    bottom: 56,
    fontFamily: "Satoshi-Regular",
    fontSize: 13,
    letterSpacing: 2.5,
    textTransform: "uppercase",
    color: TAGLINE,
  },
});
