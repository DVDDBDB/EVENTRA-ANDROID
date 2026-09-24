import { useMemo } from "react";
import { StyleSheet } from "react-native";

// EventVexa — soft modern LIGHT theme. Red accent on off-white, near-black text.
// Matches the TickerAI / EventVexa web app (bg #FAFAFA, brand #E63746, Clash Display + Satoshi).
export const colors = {
  // screen background (off-white) vs card surface (white)
  background: "#FAFAFA",
  surface: "#FFFFFF",
  onSurface: "#0A0A0B",
  surfaceSecondary: "#F4F4F5",
  onSurfaceSecondary: "#0A0A0B",
  surfaceTertiary: "#ECECEE",
  onSurfaceTertiary: "#0A0A0B",
  surfaceInverse: "#0A0A0B",
  onSurfaceInverse: "#FFFFFF",

  brand: "#E63746",
  onBrand: "#FFFFFF",
  brandPrimary: "#E63746",
  onBrandPrimary: "#FFFFFF",
  brandDark: "#C42230",
  brandSoft: "#FDECEE", // light pink used for pills / badges backgrounds
  onBrandSoft: "#E63746",
  brandSecondary: "#0A0A0B",
  onBrandSecondary: "#FFFFFF",

  success: "#16A34A",
  onSuccess: "#FFFFFF",
  warning: "#F59E0B",
  onWarning: "#0A0A0B",
  error: "#DC2626",
  onError: "#FFFFFF",
  star: "#F59E0B",

  border: "#E5E5E7",
  borderStrong: "#D4D4D8",
  divider: "#EEEEEF",
  muted: "#71717A",
  mutedStrong: "#52525B",

  // translucent overlay for image-top circular buttons (heart/share)
  overlay: "rgba(10,10,11,0.55)",
  onOverlay: "#FFFFFF",
};

export type AppColors = typeof colors;

export const fonts = {
  headingRegular: "ClashDisplay-Regular",
  headingMedium: "ClashDisplay-Medium",
  headingSemibold: "ClashDisplay-Semibold",
  headingBold: "ClashDisplay-Bold",
  // Editorial serif used for large hero headlines (matches reference).
  serifRegular: "Fraunces-Regular",
  serifMedium: "Fraunces-Medium",
  serifSemibold: "Fraunces-Semibold",
  serifBold: "Fraunces-Bold",
  bodyRegular: "Satoshi-Regular",
  bodyMedium: "Satoshi-Medium",
  bodyBold: "Satoshi-Bold",
  bodyBlack: "Satoshi-Black",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };

export function useTheme() {
  return { colors, fonts, spacing, radius };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (theme: {
    colors: AppColors;
    fonts: typeof fonts;
    spacing: typeof spacing;
    radius: typeof radius;
  }) => T
) {
  return function useStyles(): T {
    return useMemo(
      () => StyleSheet.create(factory({ colors, fonts, spacing, radius })),
      []
    );
  };
}
