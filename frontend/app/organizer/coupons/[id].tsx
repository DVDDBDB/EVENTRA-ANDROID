import React, { useState } from "react";
import { View, Text, Pressable, TextInput, FlatList, ActivityIndicator, Share } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash, Tag, Plus, ShareNetwork } from "phosphor-react-native";
import { api, ApiError } from "@/src/api/client";
import { useToast } from "@/src/components/Toast";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

type Coupon = {
  id: string;
  code: string;
  discount_type: string;
  value: number;
  usage_limit: number | null;
  used_count: number;
  status: string;
};

export default function OrganizerCoupons() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState("");
  const [limit, setLimit] = useState("");

  const q = useQuery({
    queryKey: ["organizer-coupons", id],
    queryFn: () => api.get<{ coupons: Coupon[] }>(`/organizer/events/${id}/coupons`),
  });
  const coupons = q.data?.coupons ?? [];

  const create = useMutation({
    mutationFn: () =>
      api.post(`/organizer/events/${id}/coupons`, {
        code: code.trim().toUpperCase(),
        discount_type: type,
        value: Number(value) || 0,
        min_amount: 0,
        max_discount: null,
        usage_limit: limit === "" ? null : parseInt(limit, 10),
        per_user_limit: null,
        starts_at: null,
        expires_at: null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizer-coupons", id] });
      setCode("");
      setValue("");
      setLimit("");
      toast.show("Coupon created", "success");
    },
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Could not create coupon", "error"),
  });

  const remove = useMutation({
    mutationFn: (couponId: string) => fetchDelete(couponId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizer-coupons", id] });
      toast.show("Coupon deleted", "success");
    },
    onError: () => toast.show("Could not delete coupon", "error"),
  });

  const canCreate = code.trim().length >= 3 && Number(value) > 0;

  const shareCoupon = (c: Coupon) => {
    const discount = c.discount_type === "percent" ? `${c.value}% off` : `₹${c.value} off`;
    Share.share({
      message: `🎟️ Use code ${c.code} for ${discount} on your EventVexa booking! Grab your tickets now.`,
    }).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Coupons</Text>
      </View>

      {q.isLoading ? (
        <LoadingView label="Loading coupons" />
      ) : q.isError ? (
        <ErrorView onRetry={() => q.refetch()} />
      ) : (
        <KeyboardAwareScrollView
          bottomOffset={40}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* New coupon */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>New coupon</Text>
            <TextInput
              testID="coupon-code"
              value={code}
              onChangeText={setCode}
              placeholder="Code e.g. SAVE20"
              placeholderTextColor={colors.muted}
              style={styles.input}
              autoCapitalize="characters"
            />
            <View style={styles.typeRow}>
              <Pressable testID="type-percent" style={[styles.typeBtn, type === "percent" && styles.typeOn]} onPress={() => setType("percent")}>
                <Text style={[styles.typeText, type === "percent" && styles.typeTextOn]}>% Percent</Text>
              </Pressable>
              <Pressable testID="type-flat" style={[styles.typeBtn, type === "flat" && styles.typeOn]} onPress={() => setType("flat")}>
                <Text style={[styles.typeText, type === "flat" && styles.typeTextOn]}>₹ Flat</Text>
              </Pressable>
            </View>
            <View style={styles.row}>
              <TextInput
                testID="coupon-value"
                value={value}
                onChangeText={setValue}
                placeholder={type === "percent" ? "20" : "100"}
                placeholderTextColor={colors.muted}
                style={[styles.input, { flex: 1 }]}
                keyboardType="number-pad"
              />
              <TextInput
                testID="coupon-limit"
                value={limit}
                onChangeText={setLimit}
                placeholder="Usage limit (optional)"
                placeholderTextColor={colors.muted}
                style={[styles.input, { flex: 2 }]}
                keyboardType="number-pad"
              />
            </View>
            <Pressable
              testID="create-coupon"
              style={[styles.createBtn, !canCreate && styles.disabled]}
              onPress={() => create.mutate()}
              disabled={!canCreate || create.isPending}
            >
              {create.isPending ? (
                <ActivityIndicator color={colors.onBrand} />
              ) : (
                <>
                  <Plus size={18} color={colors.onBrand} weight="bold" />
                  <Text style={styles.createText}>Create coupon</Text>
                </>
              )}
            </Pressable>
          </View>

          <Text style={styles.listTitle}>Active coupons ({coupons.length})</Text>
          {coupons.length === 0 ? (
            <Text style={styles.empty}>No coupons yet. Create one above.</Text>
          ) : (
            coupons.map((c) => (
              <View key={c.id} style={styles.couponCard} testID={`coupon-${c.code}`}>
                <View style={styles.couponIcon}>
                  <Tag size={18} color={colors.brand} weight="fill" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.couponCode}>{c.code}</Text>
                  <Text style={styles.couponMeta}>
                    {c.discount_type === "percent" ? `${c.value}% off` : `₹${c.value} off`}
                    {c.usage_limit ? ` · ${c.used_count}/${c.usage_limit} used` : ` · ${c.used_count} used`}
                  </Text>
                </View>
                <Pressable testID={`share-${c.code}`} onPress={() => shareCoupon(c)} hitSlop={8} style={styles.shareBtn}>
                  <ShareNetwork size={18} color={colors.brand} weight="bold" />
                </Pressable>
                <Pressable testID={`delete-${c.code}`} onPress={() => remove.mutate(c.id)} hitSlop={8} style={styles.delBtn}>
                  <Trash size={18} color={colors.brand} weight="bold" />
                </Pressable>
              </View>
            ))
          )}
        </KeyboardAwareScrollView>
      )}
    </View>
  );
}

// DELETE helper (api client exposes get/post/put only).
async function fetchDelete(couponId: string) {
  const BASE = process.env.EXPO_PUBLIC_VEXA_API || process.env.EXPO_PUBLIC_BACKEND_URL;
  const { getAuthToken } = await import("@/src/api/client");
  const token = getAuthToken();
  const res = await fetch(`${BASE}/api/organizer/coupons/${couponId}`, {
    method: "DELETE",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error("delete failed");
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  formCard: { borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.lg, backgroundColor: t.colors.surface, padding: 16, gap: 12, marginBottom: 24 },
  formTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  input: { minHeight: 48, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.background },
  typeRow: { flexDirection: "row", gap: 10 },
  typeBtn: { flex: 1, height: 44, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.border, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.background },
  typeOn: { backgroundColor: t.colors.brandSoft, borderColor: t.colors.brand },
  typeText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.mutedStrong },
  typeTextOn: { color: t.colors.brand },
  row: { flexDirection: "row", gap: 10 },
  createBtn: { flexDirection: "row", gap: 8, height: 50, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", marginTop: 4 },
  disabled: { opacity: 0.5 },
  createText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onBrand },
  listTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface, marginBottom: 12 },
  empty: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.muted },
  couponCard: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.lg, backgroundColor: t.colors.surface, padding: 14, marginBottom: 10 },
  couponIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors.brandSoft, alignItems: "center", justifyContent: "center" },
  couponCode: { fontFamily: fonts.headingBold, fontSize: 16, color: t.colors.onSurface, letterSpacing: 0.5 },
  couponMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 2 },
  delBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.brandSoft },
  shareBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.brandSoft, marginRight: 8 },
}));
