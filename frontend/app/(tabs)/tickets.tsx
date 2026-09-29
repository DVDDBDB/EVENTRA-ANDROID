import React from "react";
import { View, Text, FlatList, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { CalendarBlank, MapPin, CheckCircle } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { TicketItem } from "@/src/types";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Tickets() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const ticketsQuery = useQuery({
    queryKey: ["tickets"],
    queryFn: () => api.get<{ tickets: TicketItem[] }>("/tickets"),
  });

  const tickets = ticketsQuery.data?.tickets ?? [];

  const renderItem = ({ item }: { item: TicketItem }) => {
    const valid = item.status === "valid" && !item.checked_in;
    return (
      <View style={styles.ticket} testID={`ticket-${item.id}`}>
        <View style={styles.top}>
          <View style={styles.topInfo}>
            <View style={styles.statusRow}>
              <CheckCircle size={14} color={valid ? colors.success : colors.muted} weight="fill" />
              <Text style={[styles.status, !valid && { color: colors.muted }]}>
                {item.checked_in ? "Checked in" : item.status === "valid" ? "Valid" : item.status}
              </Text>
            </View>
            <Text style={styles.title} numberOfLines={2}>
              {item.event_title}
            </Text>
            <View style={styles.metaRow}>
              <CalendarBlank size={13} color={colors.muted} weight="bold" />
              <Text style={styles.meta}>
                {item.show_date}
                {item.show_time ? ` · ${item.show_time}` : ""}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <MapPin size={13} color={colors.muted} weight="bold" />
              <Text style={styles.meta} numberOfLines={1}>
                {item.venue} · {item.city}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.perforation}>
          <View style={styles.notchLeft} />
          <View style={styles.dashRow}>
            {Array.from({ length: 22 }).map((_, i) => (
              <View key={i} style={styles.dash} />
            ))}
          </View>
          <View style={styles.notchRight} />
        </View>

        <View style={styles.bottom}>
          <View style={styles.seatBlock}>
            <View style={styles.seatItem}>
              <Text style={styles.seatLabel}>CATEGORY</Text>
              <Text style={styles.seatValue}>{item.category}</Text>
            </View>
            <View style={styles.seatItem}>
              <Text style={styles.seatLabel}>HOLDER</Text>
              <Text style={styles.seatValueSm}>{item.holder_name}</Text>
            </View>
          </View>
          <View style={styles.qrBox}>
            <Image source={{ uri: item.qr }} style={styles.qr} contentFit="contain" />
          </View>
        </View>
        <Text style={styles.idText}>{item.code}</Text>
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My tickets</Text>
        <Text style={styles.headerSub}>
          {tickets.length} ticket{tickets.length === 1 ? "" : "s"} · secure QR entry
        </Text>
      </View>

      {ticketsQuery.isLoading ? (
        <LoadingView label="Loading tickets" />
      ) : ticketsQuery.isError ? (
        <ErrorView onRetry={() => ticketsQuery.refetch()} />
      ) : tickets.length === 0 ? (
        <EmptyView
          title="Your wallet is empty"
          subtitle="Tickets you book will appear here with a scannable QR code."
          ctaLabel="Find events"
          onCta={() => router.push("/(tabs)")}
        />
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(t) => t.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 20 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={ticketsQuery.isFetching && !ticketsQuery.isLoading}
              onRefresh={() => ticketsQuery.refetch()}
              tintColor={colors.brand}
            />
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface },
  headerSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, marginTop: 2 },
  ticket: { borderRadius: t.radius.xl, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, overflow: "hidden" },
  top: { flexDirection: "row", padding: 16, gap: 14 },
  topInfo: { flex: 1, gap: 3 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  status: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.success },
  title: { fontFamily: fonts.headingSemibold, fontSize: 18, lineHeight: 20, color: t.colors.onSurface, marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, flex: 1 },
  perforation: { height: 20, flexDirection: "row", alignItems: "center" },
  notchLeft: { width: 20, height: 20, borderRadius: 10, backgroundColor: t.colors.background, marginLeft: -10 },
  notchRight: { width: 20, height: 20, borderRadius: 10, backgroundColor: t.colors.background, marginRight: -10 },
  dashRow: { flex: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8 },
  dash: { width: 6, height: 1.5, backgroundColor: t.colors.borderStrong },
  bottom: { flexDirection: "row", alignItems: "center", padding: 16, gap: 14 },
  seatBlock: { flex: 1, gap: 14 },
  seatItem: { gap: 2 },
  seatLabel: { fontFamily: fonts.bodyMedium, fontSize: 10, letterSpacing: 0.5, color: t.colors.muted },
  seatValue: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  seatValueSm: { fontFamily: fonts.headingSemibold, fontSize: 14, color: t.colors.onSurface },
  qrBox: { padding: 8, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.border, backgroundColor: "#FFFFFF" },
  qr: { width: 88, height: 88 },
  idText: { fontFamily: fonts.bodyMedium, fontSize: 10, letterSpacing: 0.5, color: t.colors.muted, paddingHorizontal: 16, paddingBottom: 12 },
}));
