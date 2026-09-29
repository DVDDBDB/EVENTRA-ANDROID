import React, { useState, useMemo, useEffect } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, Modal, FlatList } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarBlank,
  CaretDown,
  Minus,
  Plus,
  Tag,
  Info,
  ArrowRight,
  Coins,
  Check,
  X,
} from "phosphor-react-native";
import { api, ApiError } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { BookingQuote, Booking } from "@/src/types";
import { formatPrice } from "@/src/format";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { useToast } from "@/src/components/Toast";
import RazorpayCheckout from "@/src/components/RazorpayCheckout";
import type { RazorpayOrder, RazorpayResult } from "@/src/components/RazorpayCheckout.types";
import { makeStyles, fonts, colors } from "@/src/theme";

type Category = {
  id: string;
  name: string;
  type: string;
  price: number;
  quantity: number;
  sold: number;
  per_user_limit?: number;
};
type Occurrence = {
  id: string;
  label: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  is_free: boolean;
  ticket_categories: Category[];
};

export default function BookingScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [occIndex, setOccIndex] = useState(0);
  const [occOpen, setOccOpen] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [useCredits, setUseCredits] = useState(false);
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [order, setOrder] = useState<RazorpayOrder | null>(null);

  const eventQuery = useQuery({
    queryKey: ["event", id],
    queryFn: () => api.get<any>(`/events/${id}`),
  });

  const event = eventQuery.data;
  const occurrences: Occurrence[] = event?.occurrences ?? [];
  const occ = occurrences[occIndex];
  const categories: Category[] = occ?.ticket_categories ?? [];
  const currency = event?.currency ?? "INR";
  const rewards = user?.rewards_balance ?? 0;

  const items = useMemo(
    () =>
      Object.entries(qty)
        .filter(([, q]) => q > 0)
        .map(([category_id, q]) => ({ category_id, qty: q })),
    [qty]
  );
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const itemsKey = JSON.stringify(items);

  // Live price quote from the server whenever selection / coupon / credits change.
  useEffect(() => {
    if (!occ || totalQty === 0) {
      setQuote(null);
      return;
    }
    let active = true;
    api
      .post<BookingQuote>("/bookings/quote", {
        event_id: id,
        occurrence_id: occ.id,
        items,
        coupon_code: appliedCoupon,
        use_credits: useCredits,
      })
      .then((q) => {
        if (active) setQuote(q);
      })
      .catch((e) => {
        if (active) {
          if (appliedCoupon) {
            toast.show(e instanceof ApiError ? e.message : "Invalid coupon", "error");
            setAppliedCoupon(null);
          }
          setQuote(null);
        }
      });
    return () => {
      active = false;
    };
  }, [id, occ, itemsKey, appliedCoupon, useCredits, totalQty]); // eslint-disable-line react-hooks/exhaustive-deps

  const goConfirm = (booking: Booking) => {
    queryClient.invalidateQueries({ queryKey: ["tickets"] });
    queryClient.invalidateQueries({ queryKey: ["bookings"] });
    router.replace(`/confirmation/${booking.id}`);
  };

  const buildPayload = () => ({
    event_id: id,
    occurrence_id: occ.id,
    items,
    coupon_code: appliedCoupon,
    use_credits: useCredits,
    invite_token: null,
  });

  const book = useMutation({
    mutationFn: (extra?: RazorpayResult) => api.post<Booking>("/bookings", { ...buildPayload(), ...(extra ?? {}) }),
    onSuccess: goConfirm,
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Booking failed", "error"),
  });

  const startPayment = useMutation({
    mutationFn: () =>
      api.post<{ free: boolean; enabled: boolean } & RazorpayOrder>("/payments/order", buildPayload()),
    onSuccess: (o) => {
      if (o.free || !o.enabled) {
        book.mutate(undefined);
      } else {
        setOrder({ order_id: o.order_id, amount: o.amount, currency: o.currency, key_id: o.key_id });
      }
    },
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Could not start payment", "error"),
  });

  const paying = startPayment.isPending || book.isPending;
  const total = quote?.total ?? 0;

  const onContinue = () => {
    if (totalQty === 0) return toast.show("Select at least one ticket", "error");
    startPayment.mutate();
  };

  const applyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    setAppliedCoupon(code);
  };

  if (eventQuery.isLoading) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <LoadingView label="Loading" />
      </View>
    );
  }
  if (eventQuery.isError || !event || !occ) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <ErrorView onRetry={() => eventQuery.refetch()} />
      </View>
    );
  }

  const banner = event.banner ?? (Array.isArray(event.images) ? event.images[0] : "");

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Select tickets</Text>
      </View>

      <KeyboardAwareScrollView
        bottomOffset={90}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      >
        {/* Event summary */}
        <View style={styles.summary}>
          <Image source={{ uri: banner }} style={styles.summaryImg} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {event.title}
            </Text>
            <Text style={styles.summaryMeta} numberOfLines={1}>
              {occ.venue}, {occ.city}
            </Text>
            <View style={styles.chipRow}>
              <View style={styles.catChip}>
                <Text style={styles.catChipText}>{event.category ?? event.genre}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Occurrence / date */}
        <Text style={styles.sectionLabel}>Select date</Text>
        <Pressable
          testID="date-select"
          style={styles.dateBox}
          onPress={() => occurrences.length > 1 && setOccOpen(true)}
        >
          <CalendarBlank size={18} color={colors.onSurface} weight="bold" />
          <Text style={styles.dateText}>
            {occ.label || `${occ.date}${occ.time ? ` · ${occ.time}` : ""}`}
          </Text>
          {occurrences.length > 1 ? <CaretDown size={16} color={colors.muted} weight="bold" /> : null}
        </Pressable>

        {/* Ticket categories */}
        <Text style={styles.sectionLabel}>Tickets</Text>
        <View style={styles.ticketCard}>
          {categories.map((c, idx) => {
            const remaining = Math.max(0, (c.quantity ?? 0) - (c.sold ?? 0));
            const soldOut = remaining <= 0;
            const cur = qty[c.id] ?? 0;
            const maxSel = Math.min(c.per_user_limit ?? 10, remaining || 10);
            return (
              <View key={c.id} style={[styles.ticketRow, idx > 0 && styles.ticketRowBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ticketName}>{c.name}</Text>
                  <Text style={styles.ticketDesc}>
                    {c.type}
                    {soldOut ? " · Sold out" : remaining <= 15 ? ` · ${remaining} left` : ""}
                  </Text>
                </View>
                <Text style={styles.ticketPrice}>{formatPrice(c.price, currency)}</Text>
                <View style={styles.stepper}>
                  <Pressable
                    testID={`minus-${c.id}`}
                    style={styles.stepMinus}
                    onPress={() => setQty((q) => ({ ...q, [c.id]: Math.max(0, (q[c.id] ?? 0) - 1) }))}
                  >
                    <Minus size={16} color={colors.onSurface} weight="bold" />
                  </Pressable>
                  <Text style={styles.stepQty} testID={`qty-${c.id}`}>
                    {cur}
                  </Text>
                  <Pressable
                    testID={`plus-${c.id}`}
                    style={[styles.stepPlus, (soldOut || cur >= maxSel) && styles.stepDisabled]}
                    disabled={soldOut || cur >= maxSel}
                    onPress={() => setQty((q) => ({ ...q, [c.id]: Math.min(maxSel, (q[c.id] ?? 0) + 1) }))}
                  >
                    <Plus size={16} color={colors.onBrand} weight="bold" />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>

        {/* Coupon */}
        <Text style={styles.sectionLabel}>Coupon</Text>
        <View style={styles.couponRow}>
          <Tag size={18} color={colors.brand} weight="bold" />
          <TextInput
            testID="coupon-input"
            value={coupon}
            onChangeText={setCoupon}
            placeholder="Enter coupon code"
            placeholderTextColor={colors.muted}
            style={styles.couponInput}
            autoCapitalize="characters"
          />
          {appliedCoupon ? (
            <Pressable
              testID="remove-coupon"
              onPress={() => {
                setAppliedCoupon(null);
                setCoupon("");
              }}
              hitSlop={8}
            >
              <X size={18} color={colors.muted} weight="bold" />
            </Pressable>
          ) : (
            <Pressable testID="apply-coupon" onPress={applyCoupon} hitSlop={8}>
              <Text style={styles.applyText}>Apply</Text>
            </Pressable>
          )}
        </View>
        {appliedCoupon && quote && quote.discount > 0 ? (
          <Text style={styles.couponOk}>“{appliedCoupon}” applied — you save {formatPrice(quote.discount, currency)}</Text>
        ) : null}

        {/* Reward points */}
        {rewards > 0 ? (
          <Pressable testID="use-credits" style={styles.creditRow} onPress={() => setUseCredits((v) => !v)}>
            <Coins size={18} color={colors.accent} weight="fill" />
            <View style={{ flex: 1 }}>
              <Text style={styles.creditTitle}>Use reward points</Text>
              <Text style={styles.creditSub}>{rewards} points available</Text>
            </View>
            <View style={[styles.check, useCredits && styles.checkOn]}>
              {useCredits ? <Check size={14} color={colors.onBrand} weight="bold" /> : null}
            </View>
          </Pressable>
        ) : null}

        {/* Price details */}
        <Text style={styles.sectionLabel}>Price details</Text>
        <View style={styles.priceBlock}>
          <Row label={`Subtotal (${totalQty})`} value={formatPrice(quote?.subtotal ?? 0, currency)} styles={styles} />
          {quote && quote.discount > 0 ? (
            <Row label="Discount" value={`- ${formatPrice(quote.discount, currency)}`} styles={styles} accent />
          ) : null}
          <View style={styles.priceRow}>
            <View style={styles.feeLabel}>
              <Text style={styles.priceRowLabel}>Convenience fee</Text>
              <Info size={14} color={colors.muted} weight="bold" />
            </View>
            <Text style={styles.priceRowValue}>{formatPrice(quote?.convenience_fee ?? 0, currency)}</Text>
          </View>
          <Row label="GST" value={formatPrice(quote?.gst ?? 0, currency)} styles={styles} />
          {quote && quote.credits_amount > 0 ? (
            <Row label="Reward points" value={`- ${formatPrice(quote.credits_amount, currency)}`} styles={styles} accent />
          ) : null}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(total, currency)}</Text>
          </View>
          {quote && quote.earn_points > 0 ? (
            <Text style={styles.earnText}>You’ll earn {quote.earn_points} reward points on this booking.</Text>
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      <KeyboardStickyView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            testID="continue-payment"
            style={[styles.continueBtn, totalQty === 0 && styles.continueDisabled]}
            onPress={onContinue}
            disabled={paying || totalQty === 0}
          >
            {paying ? (
              <ActivityIndicator color={colors.onBrand} />
            ) : (
              <>
                <Text style={styles.continueText}>
                  {total > 0 ? `Continue to payment · ${formatPrice(total, currency)}` : "Confirm booking"}
                </Text>
                <ArrowRight size={18} color={colors.onBrand} weight="bold" />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardStickyView>

      {/* Occurrence picker */}
      <Modal visible={occOpen} transparent animationType="slide" onRequestClose={() => setOccOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setOccOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Select date</Text>
            <Pressable onPress={() => setOccOpen(false)} hitSlop={8}>
              <X size={22} color={colors.onSurface} weight="bold" />
            </Pressable>
          </View>
          <FlatList
            data={occurrences}
            keyExtractor={(o) => o.id}
            renderItem={({ item, index }) => {
              const active = index === occIndex;
              return (
                <Pressable
                  style={styles.occRow}
                  onPress={() => {
                    setOccIndex(index);
                    setQty({});
                    setOccOpen(false);
                  }}
                >
                  <Text style={[styles.occText, active && styles.occTextActive]}>
                    {item.label || `${item.date}${item.time ? ` · ${item.time}` : ""}`}
                  </Text>
                  {active && <Check size={18} color={colors.brand} weight="bold" />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>

      <RazorpayCheckout
        order={order}
        eventName={event.title}
        name={user?.name}
        contact={user?.mobile ?? undefined}
        onSuccess={(r) => {
          setOrder(null);
          book.mutate(r);
        }}
        onClose={() => setOrder(null)}
      />
    </View>
  );
}

function Row({ label, value, styles, accent }: { label: string; value: string; styles: any; accent?: boolean }) {
  return (
    <View style={styles.priceRow}>
      <Text style={styles.priceRowLabel}>{label}</Text>
      <Text style={[styles.priceRowValue, accent && { color: colors.success }]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  summary: { flexDirection: "row", gap: 12, marginBottom: 24 },
  summaryImg: { width: 84, height: 84, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceTertiary },
  summaryTitle: { fontFamily: fonts.headingSemibold, fontSize: 17, color: t.colors.onSurface },
  summaryMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 2 },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  catChip: { backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  catChipText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.brand },
  sectionLabel: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface, marginBottom: 10, marginTop: 8 },
  dateBox: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, height: 52, backgroundColor: t.colors.surface, marginBottom: 8 },
  dateText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  ticketCard: { borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.lg, backgroundColor: t.colors.surface, marginBottom: 8 },
  ticketRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  ticketRowBorder: { borderTopWidth: 1, borderTopColor: t.colors.divider },
  ticketName: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  ticketDesc: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 2 },
  ticketPrice: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepMinus: { width: 30, height: 30, borderRadius: 15, backgroundColor: t.colors.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  stepPlus: { width: 30, height: 30, borderRadius: 15, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  stepDisabled: { opacity: 0.35 },
  stepQty: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onSurface, minWidth: 18, textAlign: "center" },
  couponRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, height: 52, backgroundColor: t.colors.surface },
  couponInput: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  applyText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.brand },
  couponOk: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.success, marginTop: 8 },
  creditRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, height: 60, backgroundColor: t.colors.surface, marginTop: 16 },
  creditTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.onSurface },
  creditSub: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 2 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: t.colors.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: t.colors.brandPrimary, borderColor: t.colors.brandPrimary },
  priceBlock: { gap: 10, marginBottom: 8 },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  feeLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  priceRowLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong },
  priceRowValue: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: t.colors.divider, paddingTop: 12, marginTop: 2 },
  totalLabel: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  totalValue: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  earnText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.accent, marginTop: 4 },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: t.colors.surface, borderTopWidth: 1, borderTopColor: t.colors.border },
  continueBtn: { flexDirection: "row", gap: 8, height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center" },
  continueDisabled: { opacity: 0.5 },
  continueText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(23,19,52,0.4)" },
  sheet: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16, maxHeight: "70%" },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  occRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  occText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  occTextActive: { fontFamily: fonts.bodyBold, color: t.colors.brand },
}));
