import React from "react";
import { View, Text, Pressable, FlatList, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarBlank, Ticket, Plus, Tag, QrCode } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { formatDayMonth } from "@/src/format";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function OrganizerEvents() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const q = useQuery({
    queryKey: ["organizer-events"],
    queryFn: () => api.get<any>("/organizer/events"),
  });

  const raw = q.data;
  const events: any[] = Array.isArray(raw) ? raw : raw?.events ?? raw?.items ?? [];

  const renderItem = ({ item }: { item: any }) => {
    const title = item.title ?? "Untitled event";
    const date = (Array.isArray(item.dates) ? item.dates[0] : item.date) ?? "";
    const img = item.banner ?? item.cover ?? (Array.isArray(item.images) ? item.images[0] : "");
    const sold = item.sold ?? item.tickets_sold ?? 0;
    const cap = item.capacity ?? item.total_capacity;
    const status = item.status ?? item.moderation_status;
    const eid = String(item.id ?? item.event_id ?? "");
    return (
      <View style={styles.cardWrap}>
        <View style={styles.card}>
          {img ? <Image source={{ uri: img }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {!!date && (
              <View style={styles.metaRow}>
                <CalendarBlank size={12} color={colors.muted} weight="bold" />
                <Text style={styles.meta}>{formatDayMonth(date)}</Text>
              </View>
            )}
            <View style={styles.metaRow}>
              <Ticket size={12} color={colors.brand} weight="fill" />
              <Text style={styles.meta}>{sold}{cap ? ` / ${cap}` : ""} sold</Text>
            </View>
          </View>
          {!!status && <Text style={styles.status}>{String(status)}</Text>}
        </View>
        <View style={styles.actionRow}>
          <Pressable testID={`coupons-${eid}`} style={styles.actionBtn} onPress={() => router.push(`/organizer/coupons/${eid}`)}>
            <Tag size={16} color={colors.brand} weight="bold" />
            <Text style={styles.actionText}>Coupons</Text>
          </Pressable>
          <Pressable testID={`checkin-${eid}`} style={styles.actionBtn} onPress={() => router.push(`/organizer/checkin/${eid}`)}>
            <QrCode size={16} color={colors.brand} weight="bold" />
            <Text style={styles.actionText}>Check-in</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>My events</Text>
        <Pressable testID="create-event" onPress={() => router.push("/organizer/create")} style={styles.createBtn} hitSlop={8}>
          <Plus size={18} color={colors.onBrand} weight="bold" />
          <Text style={styles.createText}>Create</Text>
        </Pressable>
      </View>
      {q.isLoading ? (
        <LoadingView label="Loading events" />
      ) : q.isError ? (
        <ErrorView onRetry={() => q.refetch()} />
      ) : events.length === 0 ? (
        <EmptyView
          title="No events yet"
          subtitle="Create your first event to start selling tickets."
          ctaLabel="Create event"
          onCta={() => router.push("/organizer/create")}
        />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e, i) => String(e.id ?? e.event_id ?? i)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 12 }}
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
  headerTitle: { flex: 1, fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  createBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: t.radius.pill, backgroundColor: t.colors.brandPrimary },
  createText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.onBrand },
  cardWrap: { borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, overflow: "hidden" },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  thumb: { width: 60, height: 60, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceTertiary },
  info: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onSurface },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  status: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.brand, textTransform: "capitalize" },
  actionRow: { flexDirection: "row", borderTopWidth: 1, borderTopColor: t.colors.divider },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12 },
  actionText: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.brand },
}));
