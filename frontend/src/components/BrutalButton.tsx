import React from "react";
import { Pressable, Text, ActivityIndicator, View, Platform, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { makeStyles, fonts, colors, gradients } from "@/src/theme";

type Props = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "dark" | "outline";
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  icon?: React.ReactNode;
};

export default function AppButton({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  testID,
  icon,
}: Props) {
  const styles = useStyles();
  const handle = () => {
    if (disabled || loading) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };
  const containerVariant =
    variant === "primary" ? styles.primary : variant === "dark" ? styles.dark : styles.outline;
  const textVariant = variant === "outline" ? styles.outlineText : styles.solidText;
  const spinnerColor = variant === "outline" ? colors.onSurface : colors.onBrand;

  return (
    <Pressable
      testID={testID}
      onPress={handle}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        containerVariant,
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {variant === "primary" && (
        <LinearGradient
          colors={gradients.brandDiagonal}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}
        />
      )}
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text style={[textVariant, icon ? { marginLeft: 8 } : null]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: t.radius.pill,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: t.colors.brandPrimary },
  dark: { backgroundColor: t.colors.brandSecondary },
  outline: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.45 },
  solidText: { color: t.colors.onBrand, fontFamily: fonts.bodyBold, fontSize: 16 },
  outlineText: { color: t.colors.onSurface, fontFamily: fonts.bodyBold, fontSize: 16 },
}));
