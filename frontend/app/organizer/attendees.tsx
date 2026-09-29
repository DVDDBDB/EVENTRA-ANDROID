import React from "react";
import { View, Text, Pressable, FlatList, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, User } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function OrganizerAttendees() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const q = useQuery({
    queryKey: ["organizer-attendees"],
    queryFn: () => api.get<any>("/organizer/attendees"),
  });

  const raw = q.data;
  const attendees: any[] = Array.isArray(raw) ? raw : raw?.attendees ?? raw?.items ?? [];

  const renderItem = ({ item }: { item: any }) => {
    const name = item.name ?? item.attendee_name ?? item.full_name ?? "Guest";
    const email = item.email ?? item.attendee_email ?? item.contact ?? "";
    const evt = item.event_title ?? item.event ?? item.category ?? "";
    const qty = item.quantity ?? item.tickets ?? item.seats ?? 1;
    return (
      <View style={styles.card}>
        <View style={styles.avatar}><User size={18} color={colors.brand} weight="fill" /></View>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {!!email && <Text style={styles.meta} numberOfLines={1}>{email}</Text>}
          {!!evt && <Text style={styles.evt} numberOfLines={1}>{evt}</Text>}
        </View>
        <Text style={styles.qty}>×{qty}</Text>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Attendees</Text>
      </View>
      {q.isLoading ? (
        <LoadingView label="Loading attendees" />
      ) : q.isError ? (
        <ErrorView onRetry={() => q.refetch()} />
      ) : attendees.length === 0 ? (
        <EmptyView title="No attendees yet" subtitle="People who book your events will show up here." />
      ) : (
        <FlatList
          data={attendees}
          keyExtractor={(a, i) => String(a.id ?? a.ticket_id ?? i)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 10 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={q.isFetching && !q.isLoading} onRefresh={() => q.refetch()} tintColor={colors.brand} />}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: t.colors.brandSoft, alignItems: "center", justifyContent: "center" },
  info: { flex: 1 },
  name: { fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onSurface },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 1 },
  evt: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.brand, marginTop: 1 },
  qty: { fontFamily: fonts.headingBold, fontSize: 16, color: t.colors.onSurface },
}));
