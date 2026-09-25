import React from "react";
import { Image, ImageStyle, StyleProp } from "react-native";

// EventVexa artwork (transparent PNGs cropped from the master logo).
const MARK = require("@/assets/images/ev-mark.png");
const FULL = require("@/assets/images/ev-logo-full.png");
const RATIOS = { mark: 1052 / 551, full: 1342 / 773 };

export default function BrandMark({
  height = 40,
  variant = "mark",
  style,
}: {
  height?: number;
  variant?: "mark" | "full";
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={variant === "full" ? FULL : MARK}
      style={[{ height, width: height * RATIOS[variant] }, style]}
      resizeMode="contain"
      accessibilityLabel="EventVexa"
    />
  );
}
