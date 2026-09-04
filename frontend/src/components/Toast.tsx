import React, { createContext, useContext, useCallback, useRef, useState } from "react";
import { Text, Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { makeStyles, fonts } from "@/src/theme";

type ToastType = "success" | "error" | "info";
type ToastCtx = { show: (message: string, type?: ToastType) => void };

const Ctx = createContext<ToastCtx>({ show: () => {} });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState("");
  const [type, setType] = useState<ToastType>("info");
  const [visible, setVisible] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (message: string, t: ToastType = "info") => {
      setMsg(message);
      setType(t);
      setVisible(true);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, friction: 8 }),
      ]).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
          Animated.timing(translateY, { toValue: -12, duration: 220, useNativeDriver: true }),
        ]).start(() => setVisible(false));
      }, 2600);
    },
    [opacity, translateY]
  );

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      {visible ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.wrap, { top: insets.top + 10, opacity, transform: [{ translateY }] }]}
        >
          <View
            style={[
              styles.toast,
              type === "success" && styles.success,
              type === "error" && styles.error,
              type === "info" && styles.info,
            ]}
          >
            <Text style={styles.text} testID="toast-message">
              {msg}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 9999, alignItems: "stretch" },
  toast: {
    borderRadius: t.radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  success: { backgroundColor: t.colors.success },
  error: { backgroundColor: t.colors.error },
  info: { backgroundColor: t.colors.brandSecondary },
  text: { color: t.colors.onBrand, fontFamily: fonts.bodyBold, fontSize: 14 },
}));
