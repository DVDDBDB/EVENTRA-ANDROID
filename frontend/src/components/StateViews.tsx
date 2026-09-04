import React from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { makeStyles, fonts, colors } from "@/src/theme";
import AppButton from "./BrutalButton";

export function LoadingView({ label = "Loading" }: { label?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.center} testID="loading-view">
      <ActivityIndicator size="large" color={colors.brand} />
      <Text style={styles.sub}>{label}…</Text>
    </View>
  );
}

export function ErrorView({ onRetry }: { onRetry: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.center} testID="error-view">
      <Text style={styles.big}>Something went wrong</Text>
      <Text style={styles.sub}>We couldn&apos;t load this. Please try again.</Text>
      <View style={styles.btn}>
        <AppButton label="Retry" onPress={onRetry} testID="retry-button" />
      </View>
    </View>
  );
}

export function EmptyView({
  title,
  subtitle,
  ctaLabel,
  onCta,
}: {
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.center} testID="empty-view">
      <Text style={styles.big}>{title}</Text>
      {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      {ctaLabel && onCta ? (
        <View style={styles.btn}>
          <AppButton label={ctaLabel} onPress={onCta} testID="empty-cta-button" />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 },
  big: { fontFamily: fonts.headingSemibold, fontSize: 24, color: t.colors.onSurface, textAlign: "center" },
  sub: { fontFamily: fonts.bodyRegular, fontSize: 14, color: t.colors.muted, textAlign: "center" },
  btn: { marginTop: 12, alignSelf: "stretch" },
}));
