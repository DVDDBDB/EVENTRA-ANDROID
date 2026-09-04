import React, { useRef, useState, useMemo, useCallback } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import BottomSheet, { BottomSheetView, BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import {
  ArrowLeft,
  CalendarBlank,
  MapPin,
  User,
  Minus,
  Plus,
  Star,
  Heart,
} from "phosphor-react-native";
import { api, ApiError } from "@/src/api/client";
import { EventItem, TicketItem } from "@/src/types";
import { formatEventDate, formatPrice } from "@/src/format";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { useToast } from "@/src/components/Toast";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import { makeStyles, fonts, colors } from "@/src/theme";

const SECTIONS = ["General", "VIP", "Front Row"];

export default function EventDetail() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["60%"], []);

  const [quantity, setQuantity] = useState(1);
  const [section, setSection] = useState("General");

  const eventQuery = useQuery({
    queryKey: ["event", id],
    queryFn: () => api.get<{ event: EventItem }>(`/events/${id}`),
  });

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const favorited = (favQuery.data?.event_ids ?? []).includes(id as string);

  const reserve = useMutation({
    mutationFn: () =>
      api.post<{ ticket: TicketItem }>(`/events/${id}/reserve`, { quantity, section }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      sheetRef.current?.close();
      toast.show("Ticket booked — check your wallet!", "success");
      setTimeout(() => router.push("/(tabs)/tickets"), 400);
    },
    onError: (e) => {
      toast.show(e instanceof ApiError ? e.message : "Could not book", "error");
    },
  });

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />
    ),
    []
  );

  if (eventQuery.isLoading) {
    return (
      <View style={styles.root}>
        <LoadingView label="Loading event" />
      </View>
    );
  }
  if (eventQuery.isError || !eventQuery.data) {
    return (
      <View style={styles.root}>
        <ErrorView onRetry={() => eventQuery.refetch()} />
      </View>
    );
  }

  const event = eventQuery.data.event;
  const total = event.price * quantity;

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.hero}>
          <Image source={{ uri: event.image_url }} style={styles.heroImg} contentFit="cover" transition={200} />
          <LinearGradient
            colors={["rgba(10,10,11,0.45)", "transparent", "rgba(10,10,11,0.85)"]}
            locations={[0, 0.4, 1]}
            style={styles.heroScrim}
          />
          <View style={[styles.heroTop, { top: insets.top + 8 }]}>
            <Pressable testID="back-button" onPress={() => router.back()} style={styles.circleBtn}>
              <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
            </Pressable>
            <Pressable
              testID="fav-button"
              onPress={() => toggleFav.mutate(event.event_id)}
              style={styles.circleBtn}
            >
              <Heart
                size={22}
                color={favorited ? colors.brand : colors.onSurface}
                weight={favorited ? "fill" : "regular"}
              />
            </Pressable>
          </View>
          <View style={styles.heroBottom}>
            {event.featured ? (
              <View style={styles.catTag}>
                <Text style={styles.catText}>Featured · {event.category}</Text>
              </View>
            ) : (
              <View style={styles.catTag}>
                <Text style={styles.catText}>{event.category}</Text>
              </View>
            )}
            <Text style={styles.title}>{event.title}</Text>
            {event.rating > 0 ? (
              <View style={styles.ratingRow}>
                <Star size={15} color={colors.star} weight="fill" />
                <Text style={styles.ratingText}>
                  {event.rating.toFixed(1)} ({event.rating_count} reviews)
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <CalendarBlank size={18} color={colors.brand} weight="bold" />
              <Text style={styles.infoText}>{formatEventDate(event.date)}</Text>
            </View>
            <View style={styles.infoRow}>
              <MapPin size={18} color={colors.brand} weight="bold" />
              <Text style={styles.infoText}>
                {event.venue} · {event.city}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <User size={18} color={colors.brand} weight="bold" />
              <Text style={styles.infoText}>By {event.organizer}</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>About this event</Text>
          <Text style={styles.desc}>{event.description}</Text>

          {event.tags.length > 0 && (
            <View style={styles.tagRow}>
              {event.tags.map((tg) => (
                <View key={tg} style={styles.tagChip}>
                  <Text style={styles.tagText}>#{tg}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.cta, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.priceCol}>
          <Text style={styles.priceLabel}>Starting from</Text>
          <Text style={styles.priceValue}>{formatPrice(event.price, event.currency)}</Text>
        </View>
        <Pressable
          testID="get-tickets-button"
          style={styles.getBtn}
          onPress={() => {
            setQuantity(1);
            setSection("General");
            sheetRef.current?.expand();
          }}
        >
          <Text style={styles.getBtnText}>Book now</Text>
        </Pressable>
      </View>

      <BottomSheet
        ref={sheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: colors.borderStrong, width: 44 }}
        backgroundStyle={styles.sheetBg}
      >
        <BottomSheetView style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.sheetTitle}>Checkout</Text>
          <Text style={styles.sheetEvent} numberOfLines={1}>
            {event.title}
          </Text>

          <Text style={styles.fieldLabel}>Section</Text>
          <View style={styles.sectionRow}>
            {SECTIONS.map((s) => {
              const active = section === s;
              return (
                <Pressable
                  key={s}
                  testID={`section-${s}`}
                  onPress={() => setSection(s)}
                  style={[styles.sectionChip, active ? styles.sectionActive : styles.sectionIdle]}
                >
                  <Text style={[styles.sectionChipText, active && styles.sectionChipTextActive]}>{s}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Quantity</Text>
          <View style={styles.qtyRow}>
            <Pressable testID="qty-minus" style={styles.qtyBtn} onPress={() => setQuantity((q) => Math.max(1, q - 1))}>
              <Minus size={20} color={colors.onSurface} weight="bold" />
            </Pressable>
            <Text style={styles.qtyValue} testID="qty-value">
              {quantity}
            </Text>
            <Pressable testID="qty-plus" style={styles.qtyBtn} onPress={() => setQuantity((q) => Math.min(10, q + 1))}>
              <Plus size={20} color={colors.onSurface} weight="bold" />
            </Pressable>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{event.price === 0 ? "Free" : formatPrice(total, event.currency)}</Text>
          </View>

          <Pressable
            testID="confirm-reserve"
            style={styles.confirmBtn}
            onPress={() => reserve.mutate()}
            disabled={reserve.isPending}
          >
            {reserve.isPending ? (
              <ActivityIndicator color={colors.onBrand} />
            ) : (
              <Text style={styles.confirmText}>{event.price === 0 ? "Reserve now" : "Confirm & pay"}</Text>
            )}
          </Pressable>
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  hero: { height: 400, backgroundColor: "#000" },
  heroImg: { width: "100%", height: "100%" },
  heroScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  heroTop: { position: "absolute", left: 20, right: 20, flexDirection: "row", justifyContent: "space-between" },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  heroBottom: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 20 },
  catTag: { alignSelf: "flex-start", backgroundColor: t.colors.brandPrimary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: t.radius.pill, marginBottom: 12 },
  catText: { color: t.colors.onBrand, fontFamily: fonts.bodyBold, fontSize: 12 },
  title: { color: t.colors.onBrand, fontFamily: fonts.headingBold, fontSize: 32, lineHeight: 36 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  ratingText: { color: t.colors.onBrand, fontFamily: fonts.bodyMedium, fontSize: 13 },
  body: { padding: 20, gap: 16 },
  infoCard: { borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 16, gap: 12 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  infoText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface, flex: 1 },
  sectionLabel: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  desc: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 24, color: t.colors.mutedStrong, marginTop: -6 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tagChip: { borderRadius: t.radius.pill, backgroundColor: t.colors.surfaceSecondary, paddingHorizontal: 12, paddingVertical: 6 },
  tagText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.mutedStrong },
  cta: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  priceCol: { justifyContent: "center" },
  priceLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  priceValue: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onSurface },
  getBtn: { flex: 1, height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center" },
  getBtnText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
  sheetBg: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheet: { paddingHorizontal: 20, paddingTop: 4, gap: 8 },
  sheetTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.brand, letterSpacing: 0.5 },
  sheetEvent: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface, marginBottom: 8 },
  fieldLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong, marginTop: 10 },
  sectionRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  sectionChip: { borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.colors.border, paddingHorizontal: 16, height: 42, alignItems: "center", justifyContent: "center" },
  sectionActive: { backgroundColor: t.colors.brandSecondary, borderColor: t.colors.brandSecondary },
  sectionIdle: { backgroundColor: t.colors.surface },
  sectionChipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface },
  sectionChipTextActive: { color: t.colors.onBrandSecondary },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  qtyBtn: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: t.colors.border, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surface },
  qtyValue: { fontFamily: fonts.headingBold, fontSize: 26, color: t.colors.onSurface, minWidth: 40, textAlign: "center" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 18, borderTopWidth: 1, borderTopColor: t.colors.border, paddingTop: 14 },
  totalLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  totalValue: { fontFamily: fonts.headingBold, fontSize: 26, color: t.colors.brand },
  confirmBtn: { height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", marginTop: 14 },
  confirmText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
}));
