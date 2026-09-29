import React, { useMemo } from "react";
import { View, Text, FlatList, Pressable, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Receipt, CalendarBlank, CreditCard, Gift } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { Booking } from "@/src/types";
import { formatDateTime, formatPrice } from "@/src/format";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Payments() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const query = useQuery({
    queryKey: ["bookings"],
    queryFn: () => api.get<{ bookings: Booking[] }>("/bookings"),
  });

  const bookings = query.data?.bookings ?? [];
  const totalSpent = useMemo(() => bookings.reduce((s, b) => s + (b.total ?? 0), 0), [bookings]);

  const methodOf = (b: Booking) => {
    if (b.payment_status === "free" || b.total === 0) return "Free";
    if (b.razorpay_payment_id || b.payment_status === "paid") return "Razorpay";
    return "Card";
  };

  const renderItem = ({ item }: { item: Booking }) => {
    const isFree = item.payment_status === "free" || item.total === 0;
    return (
      <Pressable testID={`payment-${item.id}`} style={styles.card} onPress={() => router.push(`/confirmation/${item.id}`)}>
        <Image source={{ uri: item.event_banner }} style={styles.thumb} contentFit="cover" />
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{item.event_title}</Text>
          <View style={styles.metaRow}>
            <CalendarBlank size={12} color={colors.muted} weight="bold" />
            <Text style={styles.meta} numberOfLines={1}>{formatDateTime(item.created_at)}</Text>
          </View>
          <View style={styles.badgeRow}>
            <View style={styles.methodBadge}>
              {isFree ? (
                <Gift size={11} color={colors.brand} weight="fill" />
              ) : (
                <CreditCard size={11} color={colors.brand} weight="fill" />
              )}
              <Text style={styles.methodText}>{methodOf(item)}</Text>
            </View>
            <Text style={styles.qtyText}>{item.ticket_count} ticket{item.ticket_count === 1 ? "" : "s"}</Text>
          </View>
        </View>
        <View style={styles.amountCol}>
          <Text style={styles.amount}>{isFree ? "Free" : formatPrice(item.total)}</Text>
          <Text style={styles.paid}>{item.status === "confirmed" ? "Confirmed" : item.status}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Payment history</Text>
      </View>

      {query.isLoading ? (
        <LoadingView label="Loading payments" />
      ) : query.isError ? (
        <ErrorView onRetry={() => query.refetch()} />
      ) : bookings.length === 0 ? (
        <EmptyView
          title="No payments yet"
          subtitle="Your ticket purchases will show up here with dates and amounts."
          ctaLabel="Find events"
          onCta={() => router.push("/(tabs)")}
        />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          ListHeaderComponent={
            <View style={styles.summary}>
              <View style={styles.summaryIcon}>
                <Receipt size={22} color={colors.onBrand} weight="fill" />
              </View>
              <View>
                <Text style={styles.summaryLabel}>Total spent</Text>
                <Text style={styles.summaryValue}>{formatPrice(totalSpent)}</Text>
              </View>
              <Text style={styles.summaryCount}>{bookings.length} order{bookings.length === 1 ? "" : "s"}</Text>
            </View>
          }
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 12 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isFetching && !query.isLoading}
              onRefresh={() => query.refetch()}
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
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  summary: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.lg, padding: 16, marginBottom: 8 },
  summaryIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  summaryLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong },
  summaryValue: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onSurface },
  summaryCount: { marginLeft: "auto", fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.brand },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 12 },
  thumb: { width: 60, height: 60, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceTertiary },
  info: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onSurface },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, flex: 1 },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  methodBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  methodText: { fontFamily: fonts.bodyBold, fontSize: 10, color: t.colors.brand },
  qtyText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: t.colors.muted },
  amountCol: { alignItems: "flex-end" },
  amount: { fontFamily: fonts.headingBold, fontSize: 16, color: t.colors.onSurface },
  paid: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.success, marginTop: 2 },
}));
