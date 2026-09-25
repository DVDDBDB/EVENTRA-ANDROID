import React, { useState, useEffect, useMemo } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarBlank,
  Ticket as TicketIco,
  Wallet,
  MapPin,
  CaretRight,
  ArrowRight,
  Receipt,
  Heart,
  CreditCard,
  Question,
  Check,
  SignOut,
} from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { useFavorites } from "@/src/hooks/useFavorites";
import AppButton from "@/src/components/BrutalButton";
import { api, resolveImageUrl } from "@/src/api/client";
import { TicketItem, Recommendation } from "@/src/types";
import { formatDateTime, formatPrice } from "@/src/format";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Profile() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout, updateInterests } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: catData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ categories: string[] }>("/categories"),
  });
  const ticketsQuery = useQuery({
    queryKey: ["tickets"],
    queryFn: () => api.get<{ tickets: TicketItem[] }>("/tickets"),
  });
  const recoQuery = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api.get<{ recommendations: Recommendation[] }>("/recommendations"),
  });
  const favQuery = useFavorites();

  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [saving, setSaving] = useState(false);
  useEffect(() => setInterests(user?.interests ?? []), [user]);

  const tickets = ticketsQuery.data?.tickets ?? [];
  const now = Date.now();
  const upcoming = tickets.filter((t) => new Date(t.event_date).getTime() >= now);
  const nextTicket = useMemo(
    () => [...upcoming].sort((a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime())[0],
    [upcoming]
  );
  const fallbackEvent = recoQuery.data?.recommendations?.[0]?.event;
  const savedCount = favQuery.data?.event_ids?.length ?? 0;
  const walletBalance = user?.wallet_balance ?? 1500;

  const toggle = (c: string) =>
    setInterests((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const save = async () => {
    setSaving(true);
    try {
      await updateInterests(interests);
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      toast.show("Interests updated — AI picks refreshed", "success");
    } catch {
      toast.show("Could not save interests", "error");
    } finally {
      setSaving(false);
    }
  };

  const firstName = (user?.name || "there").split(" ")[0];
  const initials = (user?.name || user?.email || "?").slice(0, 2).toUpperCase();
  const dirty = JSON.stringify([...interests].sort()) !== JSON.stringify([...(user?.interests ?? [])].sort());

  const stats = [
    { icon: CalendarBlank, value: String(upcoming.length), label: "Upcoming\nevents", onPress: () => router.push("/(tabs)/tickets") },
    { icon: TicketIco, value: String(tickets.length), label: "My\ntickets", onPress: () => router.push("/(tabs)/tickets") },
    { icon: Wallet, value: formatPrice(walletBalance), label: "Wallet", onPress: () => toast.show("Wallet top-up coming soon", "info") },
  ];

  const quickActions = [
    { icon: Receipt, label: "My bookings", onPress: () => router.push("/(tabs)/tickets") },
    { icon: Heart, label: "Saved events", onPress: () => router.push("/saved") },
    { icon: CreditCard, label: "Payments", onPress: () => router.push("/payments") },
    { icon: Question, label: "Help", onPress: () => toast.show("Support: help@eventvexa.app", "info") },
  ];

  const nextEventId = nextTicket?.event_id ?? fallbackEvent?.event_id;
  const nextTitle = nextTicket?.event_title ?? fallbackEvent?.title;
  const nextDate = nextTicket?.event_date ?? fallbackEvent?.date;
  const nextVenue = nextTicket ? `${nextTicket.event_venue}, ${nextTicket.event_city}` : fallbackEvent ? `${fallbackEvent.venue}, ${fallbackEvent.city}` : "";
  const nextImage = nextTicket?.event_image ?? fallbackEvent?.image_url;
  const nextCategory = fallbackEvent && !nextTicket ? fallbackEvent.category : nextTicket ? "Booked" : "";

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {/* Greeting */}
        <View style={styles.greeting}>
          <Pressable testID="edit-avatar" style={styles.avatar} onPress={() => router.push("/profile/edit")}>
            {resolveImageUrl(user?.picture) ? (
              <Image source={{ uri: resolveImageUrl(user?.picture)! }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.hi}>Hi, {firstName}!</Text>
            <Pressable testID="edit-profile" onPress={() => router.push("/profile/edit")}>
              <Text style={styles.hiSub}>
                {user?.city ? `${user.city} · ` : ""}Edit profile
              </Text>
            </Pressable>
          </View>
          <Pressable testID="notif-bell" style={styles.bell} onPress={() => toast.show("You're all caught up!", "info")}>
            <Bell size={22} color={colors.onSurface} weight="regular" />
            <View style={styles.bellDot} />
          </Pressable>
        </View>

        {/* Banner */}
        <Pressable testID="banner" style={styles.banner} onPress={() => router.push("/(tabs)/explore")}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Events bring{"\n"}people closer.</Text>
            <Text style={styles.bannerSub}>Discover. Celebrate. Belong.</Text>
          </View>
          <View style={styles.bannerArrow}>
            <ArrowRight size={20} color={colors.onSurface} weight="bold" />
          </View>
        </Pressable>

        {/* Stat cards */}
        <View style={styles.statRow}>
          {stats.map(({ icon: Icon, value, label, onPress }, i) => (
            <Pressable key={i} testID={`stat-${i}`} style={styles.statCard} onPress={onPress}>
              <View style={styles.statTop}>
                <Icon size={20} color={colors.brand} weight="fill" />
                <CaretRight size={14} color={colors.muted} weight="bold" />
              </View>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Next event */}
        {nextEventId ? (
          <>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Next event</Text>
              <Pressable testID="see-all" style={styles.seeAll} onPress={() => router.push("/(tabs)/tickets")}>
                <Text style={styles.seeAllText}>See all</Text>
                <ArrowRight size={14} color={colors.brand} weight="bold" />
              </Pressable>
            </View>
            <Pressable
              testID="next-event"
              style={styles.nextCard}
              onPress={() => router.push(`/event/${nextEventId}`)}
            >
              <Image source={{ uri: nextImage }} style={styles.nextImg} contentFit="cover" />
              <View style={styles.nextInfo}>
                <Text style={styles.nextTitle} numberOfLines={1}>
                  {nextTitle}
                </Text>
                {nextCategory ? (
                  <View style={styles.nextChip}>
                    <Text style={styles.nextChipText}>{nextCategory}</Text>
                  </View>
                ) : null}
                <View style={styles.nextMetaRow}>
                  <CalendarBlank size={13} color={colors.muted} weight="bold" />
                  <Text style={styles.nextMeta} numberOfLines={1}>
                    {nextDate ? formatDateTime(nextDate) : ""}
                  </Text>
                </View>
                <View style={styles.nextMetaRow}>
                  <MapPin size={13} color={colors.muted} weight="bold" />
                  <Text style={styles.nextMeta} numberOfLines={1}>
                    {nextVenue}
                  </Text>
                </View>
              </View>
              <CaretRight size={20} color={colors.muted} weight="bold" />
            </Pressable>
          </>
        ) : null}

        {/* Quick actions */}
        <Text style={[styles.sectionTitle, { paddingHorizontal: 20, marginTop: 24, marginBottom: 14 }]}>
          Quick actions
        </Text>
        <View style={styles.qaRow}>
          {quickActions.map(({ icon: Icon, label, onPress }, i) => (
            <Pressable key={i} testID={`qa-${i}`} style={styles.qaCard} onPress={onPress}>
              <Icon size={22} color={colors.brand} weight="regular" />
              <Text style={styles.qaLabel}>{label}</Text>
              <CaretRight size={13} color={colors.muted} weight="bold" />
            </Pressable>
          ))}
        </View>

        {/* Interests */}
        <Text style={[styles.sectionTitle, { paddingHorizontal: 20, marginTop: 28, marginBottom: 6 }]}>
          Your interests
        </Text>
        <Text style={styles.interestSub}>Personalize your AI recommendations.</Text>
        <View style={styles.chipWrap}>
          {(catData?.categories ?? []).map((c) => {
            const active = interests.includes(c);
            return (
              <Pressable
                key={c}
                testID={`interest-${c.toLowerCase()}`}
                onPress={() => toggle(c)}
                style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
              >
                {active && <Check size={13} color={colors.onBrand} weight="bold" />}
                <Text style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextIdle]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>
        {dirty && (
          <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
            <AppButton label="Save interests" onPress={save} loading={saving} testID="save-interests" />
          </View>
        )}

        <View style={{ paddingHorizontal: 20, marginTop: 24 }}>
          <AppButton
            label="Sign out"
            variant="outline"
            onPress={logout}
            testID="logout-button"
            icon={<SignOut size={18} color={colors.onSurface} weight="bold" />}
          />
        </View>
        <Text style={styles.footer}>EventVexa · v1.0</Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  greeting: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onBrand },
  hi: { fontFamily: fonts.serifBold, fontSize: 26, color: t.colors.onSurface },
  hiSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, marginTop: 1 },
  bell: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  bellDot: { position: "absolute", top: 11, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.brand },
  banner: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.xl, padding: 20, marginBottom: 20 },
  bannerTitle: { fontFamily: fonts.serifBold, fontSize: 24, lineHeight: 28, color: t.colors.onSurface },
  bannerSub: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.mutedStrong, marginTop: 8 },
  bannerArrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors.surface, alignItems: "center", justifyContent: "center" },
  statRow: { flexDirection: "row", gap: 12, paddingHorizontal: 20 },
  statCard: { flex: 1, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 14 },
  statTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  statValue: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface },
  statLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 2, lineHeight: 15 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 24, marginBottom: 14 },
  sectionTitle: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 4 },
  seeAllText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.brand },
  nextCard: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 20, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 12 },
  nextImg: { width: 76, height: 76, borderRadius: t.radius.md, backgroundColor: t.colors.surfaceTertiary },
  nextInfo: { flex: 1, gap: 3 },
  nextTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  nextChip: { alignSelf: "flex-start", backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  nextChipText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.brand },
  nextMetaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  nextMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, flex: 1 },
  qaRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20 },
  qaCard: { flex: 1, alignItems: "center", gap: 8, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, paddingVertical: 16, paddingHorizontal: 6 },
  qaLabel: { fontFamily: fonts.bodyMedium, fontSize: 11, color: t.colors.onSurface, textAlign: "center" },
  interestSub: { fontFamily: fonts.bodyRegular, fontSize: 13, color: t.colors.muted, paddingHorizontal: 20, marginBottom: 14 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 20 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.colors.border, paddingHorizontal: 16, height: 40 },
  chipActive: { backgroundColor: t.colors.brandPrimary, borderColor: t.colors.brandPrimary },
  chipIdle: { backgroundColor: t.colors.surface },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  chipTextActive: { color: t.colors.onBrand },
  chipTextIdle: { color: t.colors.onSurface },
  footer: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, textAlign: "center", marginTop: 28 },
}));
