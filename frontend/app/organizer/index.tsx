import React from "react";
import { View, Text, Pressable, ScrollView, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { CalendarBlank, Users, Ticket, CurrencyInr, SignOut, CaretRight, ChartLineUp } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

function pick(obj: any, keys: string[], fallback: any = 0) {
  for (const k of keys) {
    if (obj && obj[k] != null) return obj[k];
  }
  return fallback;
}

export default function OrganizerDashboard() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();

  const q = useQuery({
    queryKey: ["organizer-dashboard"],
    queryFn: () => api.get<any>("/organizer/dashboard"),
  });

  const d = q.data ?? {};
  const a = d.analytics ?? d;
  const stats = [
    { label: "Events", value: String(pick(a, ["events", "total_events", "event_count"], 0)), icon: CalendarBlank },
    { label: "Tickets sold", value: String(pick(a, ["sold", "tickets_sold", "total_tickets"], 0)), icon: Ticket },
    {
      label: "Revenue",
      value: "₹" + (Number(pick(a, ["revenue", "total_revenue", "gross_revenue"], 0)) || 0).toLocaleString("en-IN"),
      icon: CurrencyInr,
    },
    {
      label: "Fill rate",
      value: a.capacity_pct != null ? `${Math.round(Number(a.capacity_pct))}%` : String(pick(a, ["capacity"], 0)),
      icon: Users,
    },
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hi}>Organizer</Text>
          <Text style={styles.name} numberOfLines={1}>{user?.name || user?.email}</Text>
        </View>
        <Pressable testID="organizer-logout" style={styles.logout} onPress={logout} hitSlop={8}>
          <SignOut size={20} color={colors.onSurface} weight="bold" />
        </Pressable>
      </View>

      {q.isLoading ? (
        <LoadingView label="Loading dashboard" />
      ) : q.isError ? (
        <ErrorView onRetry={() => q.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={q.isFetching && !q.isLoading} onRefresh={() => q.refetch()} tintColor={colors.brand} />}
        >
          <View style={styles.statGrid}>
            {stats.map((s) => (
              <View key={s.label} style={styles.statCard}>
                <View style={styles.statIcon}>
                  <s.icon size={20} color={colors.brand} weight="fill" />
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Pressable testID="go-events" style={styles.linkCard} onPress={() => router.push("/organizer/events")}>
            <View style={styles.linkIcon}><CalendarBlank size={22} color={colors.onBrand} weight="fill" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>My events</Text>
              <Text style={styles.linkSub}>Create and manage your events</Text>
            </View>
            <CaretRight size={18} color={colors.muted} weight="bold" />
          </Pressable>

          <Pressable testID="go-attendees" style={styles.linkCard} onPress={() => router.push("/organizer/attendees")}>
            <View style={[styles.linkIcon, { backgroundColor: colors.accent }]}><Users size={22} color={colors.onBrand} weight="fill" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>Attendees</Text>
              <Text style={styles.linkSub}>See everyone coming to your events</Text>
            </View>
            <CaretRight size={18} color={colors.muted} weight="bold" />
          </Pressable>

          <Pressable testID="go-create" style={styles.linkCard} onPress={() => router.push("/organizer/create")}>
            <View style={[styles.linkIcon, { backgroundColor: colors.brand }]}><ChartLineUp size={22} color={colors.onBrand} weight="fill" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>Create event</Text>
              <Text style={styles.linkSub}>Publish a new event in minutes</Text>
            </View>
            <CaretRight size={18} color={colors.muted} weight="bold" />
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  hi: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted },
  name: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface },
  logout: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: { width: "47%", flexGrow: 1, backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, padding: 16, gap: 6 },
  statIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  statValue: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onSurface },
  statLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted },
  linkCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, padding: 16 },
  linkIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  linkTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  linkSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, marginTop: 2 },
  noteCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.lg, padding: 14 },
  noteText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong },
}));
