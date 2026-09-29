import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  CalendarBlank,
  Ticket as TicketIco,
  Coins,
  MapPin,
  CaretRight,
  ArrowRight,
  Receipt,
  Heart,
  CreditCard,
  Question,
  SignOut,
} from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { useFavorites } from "@/src/hooks/useFavorites";
import AppButton from "@/src/components/BrutalButton";
import { api, resolveImageUrl } from "@/src/api/client";
import { TicketItem } from "@/src/types";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Profile() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const toast = useToast();

  const ticketsQuery = useQuery({
    queryKey: ["tickets"],
    queryFn: () => api.get<{ tickets: TicketItem[] }>("/tickets"),
  });
  const favQuery = useFavorites();

  const tickets = ticketsQuery.data?.tickets ?? [];
  const now = Date.now();
  const upcoming = tickets.filter((t) => new Date(t.show_date).getTime() >= now);
  const nextTicket = useMemo(
    () => [...upcoming].sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())[0],
    [upcoming]
  );
  const savedCount = favQuery.data?.event_ids?.length ?? 0;
  const rewards = user?.rewards_balance ?? 0;

  const firstName = (user?.name || "there").split(" ")[0];
  const initials = (user?.name || user?.email || "?").slice(0, 2).toUpperCase();

  const stats = [
    { icon: CalendarBlank, value: String(upcoming.length), label: "Upcoming\nevents", onPress: () => router.push("/(tabs)/tickets") },
    { icon: TicketIco, value: String(tickets.length), label: "My\ntickets", onPress: () => router.push("/(tabs)/tickets") },
    { icon: Coins, value: String(rewards), label: "Reward\npoints", onPress: () => toast.show(`${rewards} reward points available`, "info") },
  ];

  const quickActions = [
    { icon: Receipt, label: "My bookings", onPress: () => router.push("/(tabs)/tickets") },
    { icon: Heart, label: `Saved (${savedCount})`, onPress: () => router.push("/saved") },
    { icon: CreditCard, label: "Payments", onPress: () => router.push("/payments") },
    { icon: Question, label: "Help", onPress: () => toast.show("Support: help@eventvexa.app", "info") },
  ];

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
              <Text style={styles.hiSub}>Edit profile</Text>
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
        {nextTicket ? (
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
              onPress={() => router.push(`/event/${nextTicket.event_id}`)}
            >
              <View style={styles.nextIconBox}>
                <TicketIco size={26} color={colors.onBrand} weight="fill" />
              </View>
              <View style={styles.nextInfo}>
                <Text style={styles.nextTitle} numberOfLines={1}>{nextTicket.event_title}</Text>
                <View style={styles.nextChip}>
                  <Text style={styles.nextChipText}>Booked · {nextTicket.category}</Text>
                </View>
                <View style={styles.nextMetaRow}>
                  <CalendarBlank size={13} color={colors.muted} weight="bold" />
                  <Text style={styles.nextMeta} numberOfLines={1}>
                    {nextTicket.show_date}
                    {nextTicket.show_time ? ` · ${nextTicket.show_time}` : ""}
                  </Text>
                </View>
                <View style={styles.nextMetaRow}>
                  <MapPin size={13} color={colors.muted} weight="bold" />
                  <Text style={styles.nextMeta} numberOfLines={1}>{nextTicket.venue}, {nextTicket.city}</Text>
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
              <Text style={styles.qaLabel} numberOfLines={1}>{label}</Text>
              <CaretRight size={13} color={colors.muted} weight="bold" />
            </Pressable>
          ))}
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 28 }}>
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
  nextIconBox: { width: 76, height: 76, borderRadius: t.radius.md, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  nextInfo: { flex: 1, gap: 3 },
  nextTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  nextChip: { alignSelf: "flex-start", backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  nextChipText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.brand },
  nextMetaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  nextMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, flex: 1 },
  qaRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20 },
  qaCard: { flex: 1, alignItems: "center", gap: 8, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, paddingVertical: 16, paddingHorizontal: 6 },
  qaLabel: { fontFamily: fonts.bodyMedium, fontSize: 11, color: t.colors.onSurface, textAlign: "center" },
  footer: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, textAlign: "center", marginTop: 28 },
}));
