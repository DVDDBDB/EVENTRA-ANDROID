import React, { useState, useMemo } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator } from "react-native";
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
  CaretRight,
  ArrowRight,
} from "phosphor-react-native";
import { api, ApiError } from "@/src/api/client";
import { vexaEventToItem } from "@/src/api/adapters";
import { EventItem } from "@/src/types";
import { formatDateTime, formatPrice } from "@/src/format";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { useToast } from "@/src/components/Toast";
import RazorpayCheckout from "@/src/components/RazorpayCheckout";
import type { RazorpayOrder, RazorpayResult } from "@/src/components/RazorpayCheckout.types";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Booking() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [qty, setQty] = useState<{ general: number; vip: number }>({ general: 1, vip: 0 });
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [order, setOrder] = useState<RazorpayOrder | null>(null);

  const eventQuery = useQuery({
    queryKey: ["event", id],
    queryFn: async () => {
      const v = await api.get<any>(`/events/${id}`);
      return { event: vexaEventToItem(v.event ?? v) };
    },
  });

  const event = eventQuery.data?.event;

  const types = useMemo(() => {
    if (!event) return [];
    return [
      { key: "general" as const, name: "General entry", desc: "Access to main grounds", price: event.price },
      { key: "vip" as const, name: "VIP entry", desc: "Premium viewing area with lounge access", price: Math.round(event.price * 2) || (event.price === 0 ? 0 : 0) },
    ];
  }, [event]);

  const subtotal = types.reduce((s, t) => s + t.price * qty[t.key], 0);
  const totalQty = qty.general + qty.vip;
  const fees = subtotal > 0 ? 50 : 0;
  const total = subtotal + fees;

  const bookingPayload = () => ({
    date: event?.date,
    items: types.map((t) => ({ name: t.name, price: t.price, quantity: qty[t.key] })),
    attendee_name: name,
    attendee_mobile: mobile,
  });

  const onPaid = (data: { ticket?: { ticket_id?: string } }) => {
    queryClient.invalidateQueries({ queryKey: ["tickets"] });
    queryClient.invalidateQueries({ queryKey: ["payment-history"] });
    const ticketId = data?.ticket?.ticket_id;
    if (ticketId) router.replace(`/confirmation/${ticketId}`);
    else router.replace("/(tabs)/tickets");
  };

  // Free events: reserve instantly (no payment gateway).
  const freeBook = useMutation({
    mutationFn: () => api.post<{ ticket: { ticket_id: string } }>(`/events/${id}/book`, bookingPayload()),
    onSuccess: onPaid,
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Booking failed", "error"),
  });

  // Paid events: create a Razorpay order, then open checkout.
  const createOrder = useMutation({
    mutationFn: () =>
      api.post<RazorpayOrder>(`/payments/razorpay/order?event_id=${id}`, bookingPayload()),
    onSuccess: (o) => setOrder(o),
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Could not start payment", "error"),
  });

  // Verify the payment signature server-side, then issue the ticket.
  const verify = useMutation({
    mutationFn: (r: RazorpayResult) => api.post<{ ticket: { ticket_id: string } }>(`/payments/razorpay/verify`, r),
    onSuccess: onPaid,
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Payment verification failed", "error"),
  });

  const paying = createOrder.isPending || verify.isPending || freeBook.isPending;

  const canContinue = totalQty > 0 && name.trim().length > 1 && mobile.trim().length >= 6;

  const onContinue = () => {
    if (totalQty === 0) return toast.show("Select at least one ticket", "error");
    if (name.trim().length < 2) return toast.show("Please enter your name", "error");
    if (mobile.trim().length < 6) return toast.show("Please enter a valid mobile number", "error");
    if (total <= 0) freeBook.mutate();
    else createOrder.mutate();
  };

  if (eventQuery.isLoading) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <LoadingView label="Loading" />
      </View>
    );
  }
  if (eventQuery.isError || !event) {
    return (
      <View style={styles.root}>
        <View style={{ paddingTop: insets.top }} />
        <ErrorView onRetry={() => eventQuery.refetch()} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Header */}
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
          <Image source={{ uri: event.image_url }} style={styles.summaryImg} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle} numberOfLines={1}>
              {event.title}
            </Text>
            <Text style={styles.summaryMeta}>{formatDateTime(event.date)}</Text>
            <Text style={styles.summaryMeta} numberOfLines={1}>
              {event.venue}, {event.city}
            </Text>
            <View style={styles.chipRow}>
              <View style={styles.catChip}>
                <Text style={styles.catChipText}>{event.category}</Text>
              </View>
              {event.tags[0] ? (
                <View style={styles.tagChip}>
                  <Text style={styles.tagChipText}>{event.tags[0]}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* Date */}
        <Text style={styles.sectionLabel}>Select date</Text>
        <View style={styles.dateBox}>
          <CalendarBlank size={18} color={colors.onSurface} weight="bold" />
          <Text style={styles.dateText}>{formatDateTime(event.date).split(" • ")[0]}</Text>
          <CaretDown size={16} color={colors.muted} weight="bold" />
        </View>

        {/* Tickets */}
        <Text style={styles.sectionLabel}>Tickets</Text>
        <View style={styles.ticketCard}>
          {types.map((tt, idx) => (
            <View key={tt.key} style={[styles.ticketRow, idx > 0 && styles.ticketRowBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ticketName}>{tt.name}</Text>
                <Text style={styles.ticketDesc}>{tt.desc}</Text>
              </View>
              <Text style={styles.ticketPrice}>{formatPrice(tt.price, event.currency)}</Text>
              <View style={styles.stepper}>
                <Pressable
                  testID={`minus-${tt.key}`}
                  style={styles.stepMinus}
                  onPress={() => setQty((q) => ({ ...q, [tt.key]: Math.max(0, q[tt.key] - 1) }))}
                >
                  <Minus size={16} color={colors.onSurface} weight="bold" />
                </Pressable>
                <Text style={styles.stepQty} testID={`qty-${tt.key}`}>
                  {qty[tt.key]}
                </Text>
                <Pressable
                  testID={`plus-${tt.key}`}
                  style={styles.stepPlus}
                  onPress={() => setQty((q) => ({ ...q, [tt.key]: Math.min(10, q[tt.key] + 1) }))}
                >
                  <Plus size={16} color={colors.onBrand} weight="bold" />
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {/* Coupon */}
        <Pressable
          testID="apply-coupon"
          style={styles.couponRow}
          onPress={() => toast.show("No active coupons right now", "info")}
        >
          <Tag size={18} color={colors.onSurface} weight="bold" />
          <Text style={styles.couponText}>Apply coupon</Text>
          <CaretRight size={18} color={colors.muted} weight="bold" />
        </Pressable>

        {/* Price details */}
        <Text style={styles.sectionLabel}>Price details</Text>
        <View style={styles.priceBlock}>
          <View style={styles.priceRow}>
            <Text style={styles.priceRowLabel}>Tickets ({totalQty})</Text>
            <Text style={styles.priceRowValue}>{formatPrice(subtotal, event.currency)}</Text>
          </View>
          <View style={styles.priceRow}>
            <View style={styles.feeLabel}>
              <Text style={styles.priceRowLabel}>Fees & taxes</Text>
              <Info size={14} color={colors.muted} weight="bold" />
            </View>
            <Text style={styles.priceRowValue}>{formatPrice(fees, event.currency)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(total, event.currency)}</Text>
          </View>
        </View>

        {/* Attendee */}
        <Text style={styles.sectionLabel}>Attendee details</Text>
        <View style={styles.attendeeRow}>
          <View style={styles.inputCol}>
            <Text style={styles.inputLabel}>Full name</Text>
            <TextInput
              testID="input-name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Rohan Mehta"
              placeholderTextColor={colors.muted}
              style={styles.input}
              autoCapitalize="words"
            />
          </View>
        </View>
        <View style={styles.inputCol}>
          <Text style={styles.inputLabel}>Mobile number</Text>
          <View style={styles.mobileRow}>
            <View style={styles.prefix}>
              <Text style={styles.prefixText}>+91</Text>
            </View>
            <TextInput
              testID="input-mobile"
              value={mobile}
              onChangeText={setMobile}
              placeholder="e.g. 98765 43210"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.mobileInput]}
              keyboardType="phone-pad"
            />
          </View>
        </View>
      </KeyboardAwareScrollView>

      <KeyboardStickyView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            testID="continue-payment"
            style={[styles.continueBtn, !canContinue && styles.continueDisabled]}
            onPress={onContinue}
            disabled={paying}
          >
            {paying ? (
              <ActivityIndicator color={colors.onBrand} />
            ) : (
              <>
                <Text style={styles.continueText}>Continue to payment · {formatPrice(total, event.currency)}</Text>
                <ArrowRight size={18} color={colors.onBrand} weight="bold" />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardStickyView>

      <RazorpayCheckout
        order={order}
        eventName={event.title}
        name={name}
        contact={mobile}
        onSuccess={(r) => {
          setOrder(null);
          verify.mutate(r);
        }}
        onClose={() => setOrder(null)}
      />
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
  tagChip: { backgroundColor: t.colors.surfaceSecondary, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tagChipText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: t.colors.mutedStrong },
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
  stepQty: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onSurface, minWidth: 18, textAlign: "center" },
  couponRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, height: 52, backgroundColor: t.colors.surface, marginBottom: 8 },
  couponText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.onSurface },
  priceBlock: { gap: 10, marginBottom: 8 },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  feeLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  priceRowLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong },
  priceRowValue: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: t.colors.divider, paddingTop: 12, marginTop: 2 },
  totalLabel: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  totalValue: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  attendeeRow: { flexDirection: "row", gap: 12 },
  inputCol: { flex: 1, marginBottom: 14 },
  inputLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, marginBottom: 7 },
  input: { height: 50, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  mobileRow: { flexDirection: "row", gap: 8 },
  prefix: { height: 50, paddingHorizontal: 14, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  prefixText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  mobileInput: { flex: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: t.colors.surface, borderTopWidth: 1, borderTopColor: t.colors.border },
  continueBtn: { flexDirection: "row", gap: 8, height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center" },
  continueDisabled: { opacity: 0.5 },
  continueText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
}));
