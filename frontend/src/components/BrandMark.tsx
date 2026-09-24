import React from "react";
import { Image, ImageStyle, StyleProp } from "react-native";

// EventVexa "EV" app icon mark. Uses the same artwork as the app icon / splash.
const SOURCE = require("@/assets/images/ev-mark.png");
const RATIO = 962 / 574; // native aspect ratio of the cropped mark

export default function BrandMark({
  height = 40,
  style,
}: {
  height?: number;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={SOURCE}
      style={[{ height, width: height * RATIO }, style]}
      resizeMode="contain"
      accessibilityLabel="EventVexa"
    />
  );
}
