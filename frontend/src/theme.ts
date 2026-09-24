import { useMemo } from "react";
import { StyleSheet } from "react-native";

// EventVexa — soft modern LIGHT theme. Purple + orange gradient brand, navy ink, off-white bg.
// Brand colors taken from the EventVexa logo (navy "E", purple "V", orange highlight).
export const colors = {
  // screen background (off-white) vs card surface (white)
  background: "#FAFAFB",
  surface: "#FFFFFF",
  onSurface: "#171334",
  surfaceSecondary: "#F4F2FA",
  onSurfaceSecondary: "#171334",
  surfaceTertiary: "#ECEAF4",
  onSurfaceTertiary: "#171334",
  surfaceInverse: "#211B47",
  onSurfaceInverse: "#FFFFFF",

  brand: "#7C3AED",
  onBrand: "#FFFFFF",
  brandPrimary: "#7C3AED",
  onBrandPrimary: "#FFFFFF",
  brandDark: "#5B21B6",
  brandSoft: "#F1EBFF", // light purple used for pills / badges backgrounds
  onBrandSoft: "#7C3AED",
  brandSecondary: "#211B47", // deep navy (logo "E")
  onBrandSecondary: "#FFFFFF",
  accent: "#F97316", // orange highlight from logo
  onAccent: "#FFFFFF",
  accentSoft: "#FFEDD9",

  success: "#16A34A",
  onSuccess: "#FFFFFF",
  warning: "#F59E0B",
  onWarning: "#171334",
  error: "#E11D48",
  onError: "#FFFFFF",
  star: "#F59E0B",

  border: "#E7E4F0",
  borderStrong: "#D6D1E6",
  divider: "#EEECF5",
  muted: "#7A748F",
  mutedStrong: "#544D6B",

  // translucent overlay for image-top circular buttons (heart/share)
  overlay: "rgba(23,19,52,0.55)",
  onOverlay: "#FFFFFF",
};

export type AppColors = typeof colors;

// Brand gradients (purple -> orange), matching the logo "V".
export const gradients = {
  brand: ["#7C3AED", "#A855F7", "#F97316"] as const,
  brandDiagonal: ["#5B21B6", "#7C3AED", "#F97316"] as const,
};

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
