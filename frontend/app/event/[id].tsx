import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarBlank,
  MapPin,
  Heart,
  ShareNetwork,
  UsersThree,
  IdentificationCard,
  Umbrella,
  ForkKnife,
  Ticket,
  ArrowRight,
} from "phosphor-react-native";
import { Share, Platform } from "react-native";
import { api } from "@/src/api/client";
import { vexaEventToItem } from "@/src/api/adapters";
import { EventItem } from "@/src/types";
import { formatDateTime, formatPrice } from "@/src/format";
import { LoadingView, ErrorView } from "@/src/components/StateViews";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import { makeStyles, fonts, colors } from "@/src/theme";

const GOOD_TO_KNOW = [
  { icon: UsersThree, label: "All age\ngroups welcome" },
  { icon: IdentificationCard, label: "Valid ID may\nbe required" },
  { icon: Umbrella, label: "Open air event\n(near riverfront)" },
  { icon: ForkKnife, label: "Food & beverages\navailable" },
];

export default function EventDetail() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const eventQuery = useQuery({
    queryKey: ["event", id],
    queryFn: async () => {
      const v = await api.get<any>(`/events/${id}`);
      return { event: vexaEventToItem(v.event ?? v) };
    },
  });

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const favorited = (favQuery.data?.event_ids ?? []).includes(id as string);

  const share = async (title: string) => {
    try {
      await Share.share({ message: `Check out "${title}" on EventVexa!` });
    } catch {}
  };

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
 if (!event) { return ( <View style={styles.root}> <ErrorView onRetry={() => eventQuery.refetch()} /> </View> ); } 
  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <Image source=%7B%7B+uri%3A+event.image_url+%7C%7C+%27https%3A%2F%2Fvia.placeholder.com%2F800x400%3Ftext%3DEventVexa%27+%7D%7D style={styles.heroImg} contentFit="cover" transition={200} /> 
          <LinearGradient
            colors={["rgba(10,10,11,0.4)", "transparent", "rgba(10,10,11,0.55)"]}
            locations={[0, 0.4, 1]}
            style={styles.heroScrim}
          />
          <View style={[styles.heroTop, { top: insets.top + 8 }]}>
            <Pressable testID="back-button" onPress={() => router.back()} style={styles.circleBtn}>
              <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
            </Pressable>
            <View style={styles.heroTopRight}>
              <Pressable testID="fav-button" onPress={() => toggleFav.mutate(event.event_id)} style={styles.circleBtn}>
                <Heart
                  size={20}
                  color={favorited ? colors.brand : colors.onSurface}
                  weight={favorited ? "fill" : "regular"}
                />
              </Pressable>
              <Pressable testID="share-button" onPress={() => share(event.title)} style={styles.circleBtn}>
                <ShareNetwork size={20} color={colors.onSurface} weight="regular" />
              </Pressable>
            </View>
          </View>
          <View style={styles.watermark}>
            <View style={styles.wmLogo}>
              <Ticket size={12} color={colors.onBrand} weight="fill" />
            </View>
            <View>
              <Text style={styles.wmBrand}>EventVexa</Text>
              <Text style={styles.wmTag}>More than events</Text>
            </View>
          </View>
        </View>

        {/* Content sheet */}
        <View style={styles.sheet}>
          <Text style={styles.title}>{event.title}</Text>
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

          <View style={styles.infoRow}>
            <CalendarBlank size={18} color={colors.brand} weight="bold" />
            <Text style={styles.infoText}>{formatDateTime(event.date)}</Text>
          </View>
          <View style={styles.infoRow}>
            <MapPin size={18} color={colors.brand} weight="bold" />
            <Text style={styles.infoText}>
              {event.venue}, {event.city}
            </Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionLabel}>About this event</Text>
          <Text style={styles.desc}>{event.description}</Text>

          <View style={styles.divider} />

          <Text style={styles.sectionLabel}>Good to know</Text>
          <View style={styles.gtkRow}>
            {GOOD_TO_KNOW.map(({ icon: Icon, label }, i) => (
              <View key={i} style={styles.gtkItem}>
                <Icon size={24} color={colors.onSurface} weight="regular" />
                <Text style={styles.gtkLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Sticky footer */}
      <View style={[styles.cta, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.priceCol}>
          <Text style={styles.priceValue}>From {formatPrice(event.price, event.currency)}</Text>
          <Text style={styles.priceLabel}>per person</Text>
        </View>
        <Pressable testID="get-tickets-button" style={styles.getBtn} onPress={() => router.push(`/booking/${event.event_id}`)}>
          <Text style={styles.getBtnText}>Select tickets</Text>
          <ArrowRight size={18} color={colors.onBrand} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.surface },
  hero: { height: 380, backgroundColor: "#000" },
  heroImg: { width: "100%", height: "100%" },
  heroScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  heroTop: { position: "absolute", left: 20, right: 20, flexDirection: "row", justifyContent: "space-between" },
  heroTopRight: { flexDirection: "row", gap: 10 },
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
  watermark: { position: "absolute", right: 18, bottom: 18, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(10,10,11,0.55)", borderRadius: t.radius.md, paddingHorizontal: 10, paddingVertical: 7 },
  wmLogo: { width: 22, height: 22, borderRadius: 6, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  wmBrand: { fontFamily: fonts.headingBold, fontSize: 13, color: t.colors.onBrand },
  wmTag: { fontFamily: fonts.bodyMedium, fontSize: 9, color: "rgba(255,255,255,0.85)" },
  sheet: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, padding: 20, gap: 12 },
  title: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 32, color: t.colors.onSurface },
  chipRow: { flexDirection: "row", gap: 8, marginTop: -2 },
  catChip: { backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  catChipText: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.brand },
  tagChip: { backgroundColor: t.colors.surfaceSecondary, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  tagChipText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.mutedStrong },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  infoText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface, flex: 1 },
  divider: { height: 1, backgroundColor: t.colors.divider, marginVertical: 6 },
  sectionLabel: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  desc: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 24, color: t.colors.mutedStrong },
  gtkRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  gtkItem: { flex: 1, alignItems: "center", gap: 8 },
  gtkLabel: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 15, color: t.colors.mutedStrong, textAlign: "center" },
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
  priceValue: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface },
  priceLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  getBtn: { flex: 1, flexDirection: "row", gap: 8, height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center" },
  getBtnText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
}));
