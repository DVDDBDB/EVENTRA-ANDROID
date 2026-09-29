import React, { useRef, useState } from "react";
import { View, Text, FlatList, RefreshControl, Pressable, Modal, ActivityIndicator, Platform } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { CalendarBlank, MapPin, CheckCircle, PaperPlaneTilt, Clock, X } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { TicketItem } from "@/src/types";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { useToast } from "@/src/components/Toast";
import { makeStyles, fonts, colors } from "@/src/theme";

type Reminder = { label: string; soon: boolean; ended: boolean };

function getReminder(showDate: string, showTime?: string): Reminder {
  const iso = `${showDate}T${(showTime && showTime.length >= 4 ? showTime : "00:00")}:00`;
  const start = new Date(iso).getTime();
  if (isNaN(start)) return { label: "", soon: false, ended: false };
  const diff = start - Date.now();
  if (diff <= 0) return { label: "Ended", soon: false, ended: true };
  const hours = diff / 3_600_000;
  if (hours < 3) return { label: "Starting soon", soon: true, ended: false };
  if (hours < 24) return { label: `In ${Math.round(hours)}h`, soon: true, ended: false };
  const days = Math.round(hours / 24);
  return { label: `In ${days} day${days === 1 ? "" : "s"}`, soon: false, ended: false };
}

export default function Tickets() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [shareTicket, setShareTicket] = useState<TicketItem | null>(null);
  const [sharing, setSharing] = useState(false);
  const shareCardRef = useRef<View>(null);

  const ticketsQuery = useQuery({
    queryKey: ["tickets"],
    queryFn: () => api.get<{ tickets: TicketItem[] }>("/tickets"),
  });

  const tickets = ticketsQuery.data?.tickets ?? [];

  const doShare = async () => {
    if (!shareTicket) return;
    setSharing(true);
    try {
      const uri = await captureRef(shareCardRef, {
        format: "png",
        quality: 1,
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
      });
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = uri;
        a.download = `EventVexa-ticket-${shareTicket.code}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.show("Ticket downloaded — send it to your friend", "success");
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: `${shareTicket.event_title} — EventVexa ticket`,
        });
      } else {
        toast.show("Sharing is not available on this device", "error");
      }
    } catch {
      toast.show("Could not share the ticket", "error");
    } finally {
      setSharing(false);
    }
  };

  const renderItem = ({ item }: { item: TicketItem }) => {
    const valid = item.status === "valid" && !item.checked_in;
    const rem = getReminder(item.show_date, item.show_time);
    return (
      <View style={styles.ticket} testID={`ticket-${item.id}`}>
        <View style={styles.top}>
          <View style={styles.topInfo}>
            <View style={styles.statusRow}>
              <CheckCircle size={14} color={valid ? colors.success : colors.muted} weight="fill" />
              <Text style={[styles.status, !valid && { color: colors.muted }]}>
                {item.checked_in ? "Checked in" : item.status === "valid" ? "Valid" : item.status}
              </Text>
              {rem.label ? (
                <View style={[styles.reminder, rem.soon && styles.reminderSoon, rem.ended && styles.reminderEnded]}>
                  <Clock size={11} color={rem.ended ? colors.muted : rem.soon ? colors.onBrand : colors.brand} weight="bold" />
                  <Text style={[styles.reminderText, rem.soon && { color: colors.onBrand }, rem.ended && { color: colors.muted }]}>
                    {rem.label}
                  </Text>
                </View>
              ) : null}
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
        <View style={styles.ticketFooter}>
          <Text style={styles.idText}>{item.code}</Text>
          <Pressable testID={`share-${item.id}`} style={styles.sendBtn} onPress={() => setShareTicket(item)} hitSlop={6}>
            <PaperPlaneTilt size={15} color={colors.brand} weight="fill" />
            <Text style={styles.sendText}>Send to a friend</Text>
          </Pressable>
        </View>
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

      {/* Share ticket modal */}
      <Modal visible={!!shareTicket} transparent animationType="fade" onRequestClose={() => setShareTicket(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Send ticket</Text>
              <Pressable onPress={() => setShareTicket(null)} hitSlop={8}>
                <X size={22} color={colors.onSurface} weight="bold" />
              </Pressable>
            </View>
            {shareTicket ? (
              <>
                <View ref={shareCardRef} collapsable={false} style={styles.shareCard}>
                  <Text style={styles.shareBrand}>EventVexa</Text>
                  <Text style={styles.shareEvent} numberOfLines={2}>{shareTicket.event_title}</Text>
                  <Text style={styles.shareMeta}>
                    {shareTicket.show_date}
                    {shareTicket.show_time ? ` · ${shareTicket.show_time}` : ""}
                  </Text>
                  <Text style={styles.shareMeta}>{shareTicket.venue}, {shareTicket.city}</Text>
                  <View style={styles.shareQrWrap}>
                    <Image source={{ uri: shareTicket.qr }} style={styles.shareQr} contentFit="contain" />
                  </View>
                  <Text style={styles.shareCode}>{shareTicket.code}</Text>
                  <Text style={styles.shareCat}>{shareTicket.category}</Text>
                </View>
                <Text style={styles.shareHint}>Your friend just shows this QR at entry.</Text>
                <Pressable testID="share-confirm" style={styles.shareBtn} onPress={doShare} disabled={sharing}>
                  {sharing ? (
                    <ActivityIndicator color={colors.onBrand} />
                  ) : (
                    <>
                      <PaperPlaneTilt size={18} color={colors.onBrand} weight="fill" />
                      <Text style={styles.shareBtnText}>Share via WhatsApp / more</Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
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
  statusRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  status: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.success },
  reminder: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto", backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  reminderSoon: { backgroundColor: t.colors.brandPrimary },
  reminderEnded: { backgroundColor: t.colors.surfaceSecondary },
  reminderText: { fontFamily: fonts.bodyBold, fontSize: 10, color: t.colors.brand },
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
  ticketFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
  idText: { fontFamily: fonts.bodyMedium, fontSize: 10, letterSpacing: 0.5, color: t.colors.muted },
  sendBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  sendText: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.brand },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(10,10,11,0.55)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16 },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  modalTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  shareCard: { alignItems: "center", backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.xl, padding: 20 },
  shareBrand: { fontFamily: fonts.headingBold, fontSize: 14, color: t.colors.brand, letterSpacing: 0.5, marginBottom: 8 },
  shareEvent: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface, textAlign: "center" },
  shareMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 3 },
  shareQrWrap: { padding: 14, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.border, backgroundColor: "#FFFFFF", marginTop: 14 },
  shareQr: { width: 160, height: 160 },
  shareCode: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 1, color: t.colors.muted, marginTop: 10 },
  shareCat: { fontFamily: fonts.headingSemibold, fontSize: 14, color: t.colors.onSurface, marginTop: 2 },
  shareHint: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, textAlign: "center", marginTop: 16 },
  shareBtn: { flexDirection: "row", gap: 8, height: 52, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", marginTop: 14 },
  shareBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onBrand },
}));
