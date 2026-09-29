import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, Animated, ActivityIndicator, Platform } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { CheckCircle, CalendarBlank, MapPin, Ticket as TicketIco, House, DownloadSimple } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { useToast } from "@/src/components/Toast";
import { Booking } from "@/src/types";
import { formatPrice } from "@/src/format";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Confirmation() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const scale = useRef(new Animated.Value(0)).current;
  const toast = useToast();
  const cardRef = useRef<View>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["booking", id],
    queryFn: () => api.get<Booking>(`/bookings/${id}`),
  });
  const booking = query.data;
  const ticket = booking?.tickets?.[0];

  const saveTicket = async () => {
    if (!booking) return;
    setSaving(true);
    try {
      const uri = await captureRef(cardRef, {
        format: "png",
        quality: 1,
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
      });
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = uri;
        a.download = `EventVexa-${booking.id}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.show("Ticket downloaded", "success");
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Your EventVexa ticket" });
      } else {
        toast.show("Sharing is not available on this device", "error");
      }
    } catch {
      toast.show("Could not save the ticket", "error");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (booking) {
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5, tension: 80 }).start();
    }
  }, [booking, scale]);

  if (query.isLoading) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <LoadingView label="Confirming" />
      </View>
    );
  }
  if (query.isError || !booking) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <ErrorView onRetry={() => query.refetch()} />
      </View>
    );
  }

  const isFree = booking.payment_status === "free" || booking.total === 0;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 120, paddingHorizontal: 24, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.checkWrap, { transform: [{ scale }] }]}>
          <CheckCircle size={72} color={colors.success} weight="fill" />
        </Animated.View>
        <Text style={styles.title}>Booking confirmed!</Text>
        <Text style={styles.subtitle}>
          Your {booking.ticket_count} ticket{booking.ticket_count === 1 ? "" : "s"} {booking.ticket_count === 1 ? "is" : "are"} ready. Show the QR code at entry.
        </Text>

        <View ref={cardRef} collapsable={false} style={styles.ticketCard}>
          <Image source={{ uri: booking.event_banner }} style={styles.hero} contentFit="cover" />
          <View style={styles.body}>
            <Text style={styles.eventTitle} numberOfLines={2}>{booking.event_title}</Text>
            <View style={styles.metaRow}>
              <CalendarBlank size={14} color={colors.muted} weight="bold" />
              <Text style={styles.meta}>
                {booking.show_date}
                {booking.show_time ? ` · ${booking.show_time}` : ""}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <MapPin size={14} color={colors.muted} weight="bold" />
              <Text style={styles.meta} numberOfLines={1}>{booking.venue}, {booking.city}</Text>
            </View>

            <View style={styles.perforation}>
              <View style={styles.notchLeft} />
              <View style={styles.dashRow}>
                {Array.from({ length: 20 }).map((_, i) => (<View key={i} style={styles.dash} />))}
              </View>
              <View style={styles.notchRight} />
            </View>

            {ticket ? (
              <>
                <View style={styles.qrWrap}>
                  <Image source={{ uri: ticket.qr }} style={styles.qr} contentFit="contain" />
                </View>
                <Text style={styles.ticketId}>{ticket.code}</Text>
              </>
            ) : null}

            <View style={styles.detailRow}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>TICKETS</Text>
                <Text style={styles.detailValue}>{booking.ticket_count}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>CATEGORY</Text>
                <Text style={styles.detailValue} numberOfLines={1}>{booking.line_items?.[0]?.name ?? "—"}</Text>
              </View>
              <View style={[styles.detailItem, { alignItems: "flex-end" }]}>
                <Text style={styles.detailLabel}>{isFree ? "ENTRY" : "PAID"}</Text>
                <Text style={styles.detailValue}>{isFree ? "Free" : formatPrice(booking.total)}</Text>
              </View>
            </View>
          </View>
        </View>

        <Pressable testID="save-ticket" style={styles.saveBtn} onPress={saveTicket} disabled={saving}>
          {saving ? (
            <ActivityIndicator color={colors.brand} />
          ) : (
            <>
              <DownloadSimple size={18} color={colors.brand} weight="bold" />
              <Text style={styles.saveText}>Save / share ticket</Text>
            </>
          )}
        </Pressable>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable testID="view-tickets" style={styles.primaryBtn} onPress={() => router.replace("/(tabs)/tickets")}>
          <TicketIco size={18} color={colors.onBrand} weight="fill" />
          <Text style={styles.primaryText}>View my tickets</Text>
        </Pressable>
        <Pressable testID="back-home" style={styles.secondaryBtn} onPress={() => router.replace("/(tabs)")}>
          <House size={18} color={colors.onSurface} weight="bold" />
          <Text style={styles.secondaryText}>Back to home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  checkWrap: { marginTop: 8, marginBottom: 16 },
  title: { fontFamily: fonts.serifBold, fontSize: 30, color: t.colors.onSurface, textAlign: "center" },
  subtitle: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.muted, textAlign: "center", marginTop: 8, marginBottom: 24, paddingHorizontal: 20 },
  ticketCard: { width: "100%", borderRadius: t.radius.xl, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, overflow: "hidden" },
  hero: { width: "100%", height: 150, backgroundColor: t.colors.surfaceTertiary },
  body: { padding: 20 },
  eventTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface, marginBottom: 10 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong, flex: 1 },
  perforation: { height: 24, flexDirection: "row", alignItems: "center", marginVertical: 16 },
  notchLeft: { width: 24, height: 24, borderRadius: 12, backgroundColor: t.colors.background, marginLeft: -30 },
  notchRight: { width: 24, height: 24, borderRadius: 12, backgroundColor: t.colors.background, marginRight: -30 },
  dashRow: { flex: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 },
  dash: { width: 6, height: 1.5, backgroundColor: t.colors.borderStrong },
  qrWrap: { alignSelf: "center", padding: 14, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.border, backgroundColor: "#FFFFFF" },
  qr: { width: 150, height: 150 },
  ticketId: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 1, color: t.colors.muted, textAlign: "center", marginTop: 10 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 18, borderTopWidth: 1, borderTopColor: t.colors.divider, paddingTop: 16 },
  detailItem: { gap: 4, flex: 1 },
  detailLabel: { fontFamily: fonts.bodyMedium, fontSize: 10, letterSpacing: 0.5, color: t.colors.muted },
  detailValue: { fontFamily: fonts.headingSemibold, fontSize: 14, color: t.colors.onSurface },
  saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 20, height: 50, borderRadius: t.radius.pill, borderWidth: 1.5, borderColor: t.colors.brand, backgroundColor: t.colors.brandSoft, paddingHorizontal: 20 },
  saveText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.brand },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingTop: 12, gap: 10, backgroundColor: t.colors.surface, borderTopWidth: 1, borderTopColor: t.colors.border },
  primaryBtn: { flexDirection: "row", gap: 8, height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center" },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
  secondaryBtn: { flexDirection: "row", gap: 8, height: 50, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface },
  secondaryText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
}));
