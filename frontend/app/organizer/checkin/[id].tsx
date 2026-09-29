import React from "react";
import { View, Text, Pressable, ScrollView, RefreshControl } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, QrCode, Key, MapPin, Info } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

type CheckinInfo = {
  checkin_code: string | null;
  checkin_pin: string | null;
  checkpoints: { id: string; name: string; order: number }[];
};

export default function OrganizerCheckin() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const q = useQuery({
    queryKey: ["organizer-checkin", id],
    queryFn: () => api.get<CheckinInfo>(`/organizer/events/${id}/checkin-info`),
  });
  const info = q.data;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Check-in</Text>
      </View>

      {q.isLoading ? (
        <LoadingView label="Loading" />
      ) : q.isError ? (
        <ErrorView onRetry={() => q.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={q.isFetching && !q.isLoading} onRefresh={() => q.refetch()} tintColor={colors.brand} />}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <QrCode size={30} color={colors.onBrand} weight="fill" />
            </View>
            <Text style={styles.heroTitle}>Gate check-in access</Text>
            <Text style={styles.heroSub}>Share these with your gate staff to scan tickets in the checker app.</Text>
          </View>

          {info?.checkin_code || info?.checkin_pin ? (
            <View style={styles.codeRow}>
              <View style={styles.codeCard}>
                <View style={styles.codeIcon}>
                  <QrCode size={18} color={colors.brand} weight="bold" />
                </View>
                <Text style={styles.codeLabel}>Check-in code</Text>
                <Text style={styles.codeValue}>{info?.checkin_code ?? "—"}</Text>
              </View>
              <View style={styles.codeCard}>
                <View style={styles.codeIcon}>
                  <Key size={18} color={colors.brand} weight="bold" />
                </View>
                <Text style={styles.codeLabel}>PIN</Text>
                <Text style={styles.codeValue}>{info?.checkin_pin ?? "—"}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.noteCard}>
              <Info size={18} color={colors.brand} weight="bold" />
              <Text style={styles.noteText}>Publish this event to generate its check-in code and PIN.</Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>Checkpoints</Text>
          {(info?.checkpoints ?? []).length === 0 ? (
            <Text style={styles.empty}>No checkpoints configured.</Text>
          ) : (
            (info?.checkpoints ?? [])
              .sort((a, b) => a.order - b.order)
              .map((cp) => (
                <View key={cp.id} style={styles.cpCard}>
                  <MapPin size={18} color={colors.brand} weight="fill" />
                  <Text style={styles.cpName}>{cp.name}</Text>
                  <Text style={styles.cpOrder}>#{cp.order + 1}</Text>
                </View>
              ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  hero: { alignItems: "center", backgroundColor: t.colors.brandSoft, borderRadius: t.radius.xl, padding: 24, gap: 8 },
  heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  heroTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  heroSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong, textAlign: "center", lineHeight: 19 },
  codeRow: { flexDirection: "row", gap: 12 },
  codeCard: { flex: 1, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.lg, backgroundColor: t.colors.surface, padding: 16, gap: 6 },
  codeIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: t.colors.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  codeLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  codeValue: { fontFamily: fonts.headingBold, fontSize: 24, letterSpacing: 2, color: t.colors.onSurface },
  noteCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.lg, padding: 14 },
  noteText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong },
  sectionTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface, marginTop: 4 },
  empty: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.muted },
  cpCard: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.lg, backgroundColor: t.colors.surface, padding: 14 },
  cpName: { flex: 1, fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onSurface },
  cpOrder: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.brand },
}));
