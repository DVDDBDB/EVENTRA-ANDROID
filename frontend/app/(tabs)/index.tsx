import React, { useState, useMemo } from "react";
import { View, Text, Pressable, ScrollView, Modal, FlatList } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import {
  MagnifyingGlass,
  MapPin,
  CaretDown,
  Heart,
  ArrowRight,
  Check,
} from "phosphor-react-native";
import { api } from "@/src/api/client";
import { vexaEventToItem, genresToCategories, citiesToNames } from "@/src/api/adapters";
import BrandMark from "@/src/components/BrandMark";
import { EventItem } from "@/src/types";
import { formatDayMonth, formatPrice } from "@/src/format";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import CategoryChips from "@/src/components/CategoryChips";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Home() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [city, setCity] = useState("Ahmedabad");
  const [category, setCategory] = useState("All");
  const [cityOpen, setCityOpen] = useState(false);

  const { data: catData } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => genresToCategories(await api.get<any[]>("/genres")),
  });
  const { data: cityData } = useQuery({
    queryKey: ["cities"],
    queryFn: async () => citiesToNames(await api.get<any[]>("/cities")),
  });

  const eventsQuery = useQuery({
    queryKey: ["home-events", city, category],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (city !== "All") p.append("city", city);
      if (category !== "All") p.append("genre", category);
      const qs = p.toString();
      const res = await api.get<{ events: any[] }>(`/events${qs ? `?${qs}` : ""}`);
      return { events: (res.events ?? []).map(vexaEventToItem) };
    },
  });

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const favSet = useMemo(() => new Set(favQuery.data?.event_ids ?? []), [favQuery.data]);

  const events = eventsQuery.data?.events ?? [];
  const hero = events.find((e) => e.featured) ?? events[0];
  const picks = events.filter((e) => e.event_id !== hero?.event_id).slice(0, 6);

  const cityOptions = ["All", ...(cityData ?? [])];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <BrandMark height={26} />
            <Text style={styles.brand}>EventVexa</Text>
          </View>
          <Pressable testID="location-selector" style={styles.locationPill} onPress={() => setCityOpen(true)}>
            <MapPin size={16} color={colors.brand} weight="fill" />
            <Text style={styles.locationText}>{city === "All" ? "All cities" : city}</Text>
            <CaretDown size={14} color={colors.mutedStrong} weight="bold" />
          </Pressable>
        </View>

        {/* Search */}
        <Pressable testID="search-bar" style={styles.searchBar} onPress={() => router.push("/(tabs)/explore")}>
          <MagnifyingGlass size={18} color={colors.muted} weight="bold" />
          <Text style={styles.searchPlaceholder}>Search events & experiences</Text>
        </Pressable>

        {/* Categories */}
        <CategoryChips categories={catData ?? []} selected={category} onSelect={setCategory} />

        {/* Headline */}
        <View style={styles.headlineBlock}>
          <Text style={styles.headline}>Make tonight a memory.</Text>
          <Text style={styles.subhead}>Discover events, people and brighter days in your city.</Text>
        </View>

        {eventsQuery.isLoading ? (
          <View style={{ height: 320 }}>
            <LoadingView label="Loading events" />
          </View>
        ) : eventsQuery.isError ? (
          <View style={{ height: 320 }}>
            <ErrorView onRetry={() => eventsQuery.refetch()} />
          </View>
        ) : !hero ? (
          <View style={{ paddingTop: 40 }}>
            <EmptyView title="No events here yet" subtitle="Try another city or category." />
          </View>
        ) : (
          <>
            {/* Hero card */}
            <Pressable
              testID={`hero-${hero.event_id}`}
              style={styles.hero}
              onPress={() => router.push(`/event/${hero.event_id}`)}
            >
              <Image source={{ uri: hero.image_url }} style={styles.heroImg} contentFit="cover" transition={200} />
              <LinearGradient
                colors={["rgba(10,10,11,0.05)", "rgba(10,10,11,0.35)", "rgba(10,10,11,0.9)"]}
                locations={[0, 0.5, 1]}
                style={styles.heroScrim}
              />
              <View style={styles.heroCatChip}>
                <Text style={styles.heroCatText}>{hero.category}</Text>
              </View>
              <Pressable
                testID={`fav-${hero.event_id}`}
                style={styles.heroHeart}
                hitSlop={8}
                onPress={() => toggleFav.mutate(hero.event_id)}
              >
                <Heart
                  size={18}
                  color={favSet.has(hero.event_id) ? colors.brand : colors.onSurface}
                  weight={favSet.has(hero.event_id) ? "fill" : "regular"}
                />
              </Pressable>
              <View style={styles.heroInfo}>
                <Text style={styles.heroTitle} numberOfLines={1}>
                  {hero.title}
                </Text>
                <Text style={styles.heroMeta}>
                  {formatDayMonth(hero.date)} · {hero.city}
                </Text>
                <Text style={styles.heroPrice}>From {formatPrice(hero.price, hero.currency)}</Text>
              </View>
              <View style={styles.heroArrow}>
                <ArrowRight size={22} color={colors.onBrand} weight="bold" />
              </View>
            </Pressable>

            {/* Weekend picks */}
            {picks.length > 0 && (
              <>
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>Weekend picks</Text>
                  <Pressable testID="see-all" style={styles.seeAll} onPress={() => router.push("/(tabs)/explore")}>
                    <Text style={styles.seeAllText}>See all</Text>
                    <ArrowRight size={14} color={colors.brand} weight="bold" />
                  </Pressable>
                </View>
                <View style={styles.grid}>
                  {picks.map((e) => (
                    <Pressable
                      key={e.event_id}
                      testID={`pick-${e.event_id}`}
                      style={styles.pickCard}
                      onPress={() => router.push(`/event/${e.event_id}`)}
                    >
                      <Image source={{ uri: e.image_url }} style={styles.pickImg} contentFit="cover" />
                      <LinearGradient
                        colors={["rgba(10,10,11,0.1)", "rgba(10,10,11,0.85)"]}
                        style={styles.pickScrim}
                      />
                      <View style={styles.pickCatChip}>
                        <Text style={styles.pickCatText}>{e.category}</Text>
                      </View>
                      <Pressable
                        testID={`fav-${e.event_id}`}
                        style={styles.pickHeart}
                        hitSlop={6}
                        onPress={() => toggleFav.mutate(e.event_id)}
                      >
                        <Heart
                          size={15}
                          color={favSet.has(e.event_id) ? colors.brand : colors.onSurface}
                          weight={favSet.has(e.event_id) ? "fill" : "regular"}
                        />
                      </Pressable>
                      <View style={styles.pickInfo}>
                        <Text style={styles.pickTitle} numberOfLines={1}>
                          {e.title}
                        </Text>
                        <Text style={styles.pickMeta} numberOfLines={1}>
                          {formatDayMonth(e.date)} · {e.city}
                        </Text>
                        <Text style={styles.pickPrice}>From {formatPrice(e.price, e.currency)}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* City selector modal */}
      <Modal visible={cityOpen} transparent animationType="fade" onRequestClose={() => setCityOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setCityOpen(false)}>
          <Pressable style={[styles.modalCard, { paddingBottom: insets.bottom + 12 }]} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Choose your city</Text>
            <FlatList
              data={cityOptions}
              keyExtractor={(c) => c}
              renderItem={({ item }) => {
                const active = item === city;
                return (
                  <Pressable
                    testID={`city-${item}`}
                    style={styles.cityRow}
                    onPress={() => {
                      setCity(item);
                      setCityOpen(false);
                    }}
                  >
                    <View style={styles.cityLeft}>
                      <MapPin size={18} color={active ? colors.brand : colors.muted} weight={active ? "fill" : "regular"} />
                      <Text style={[styles.cityName, active && styles.cityNameActive]}>
                        {item === "All" ? "All cities" : item}
                      </Text>
                    </View>
                    {active && <Check size={18} color={colors.brand} weight="bold" />}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logoMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  brand: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onSurface },
  locationPill: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: t.colors.surface },
  locationText: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.onSurface },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 20, borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.colors.border, paddingHorizontal: 16, height: 48, backgroundColor: t.colors.surface, marginBottom: 8 },
  searchPlaceholder: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.muted },
  headlineBlock: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  headline: { fontFamily: fonts.headingBold, fontSize: 32, lineHeight: 36, color: t.colors.onSurface },
  subhead: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.muted, marginTop: 8, lineHeight: 21 },
  hero: { marginHorizontal: 20, height: 300, borderRadius: t.radius.xl, overflow: "hidden", backgroundColor: t.colors.surfaceTertiary },
  heroImg: { width: "100%", height: "100%" },
  heroScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  heroCatChip: { position: "absolute", top: 14, left: 14, backgroundColor: t.colors.surface, borderRadius: t.radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  heroCatText: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.onSurface },
  heroHeart: { position: "absolute", top: 14, right: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: t.colors.surface, alignItems: "center", justifyContent: "center" },
  heroInfo: { position: "absolute", left: 0, right: 60, bottom: 0, padding: 18 },
  heroTitle: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onBrand },
  heroMeta: { fontFamily: fonts.bodyMedium, fontSize: 13, color: "rgba(255,255,255,0.9)", marginTop: 4 },
  heroPrice: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onBrand, marginTop: 6 },
  heroArrow: { position: "absolute", right: 18, bottom: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 24, marginBottom: 14 },
  sectionTitle: { fontFamily: fonts.headingSemibold, fontSize: 20, color: t.colors.onSurface },
  seeAll: { flexDirection: "row", alignItems: "center", gap: 4 },
  seeAllText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.brand },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20, gap: 14 },
  pickCard: { width: "47%", flexGrow: 1, height: 190, borderRadius: t.radius.lg, overflow: "hidden", backgroundColor: t.colors.surfaceTertiary },
  pickImg: { width: "100%", height: "100%" },
  pickScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  pickCatChip: { position: "absolute", top: 10, left: 10, backgroundColor: t.colors.surface, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pickCatText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.onSurface },
  pickHeart: { position: "absolute", top: 10, right: 10, width: 30, height: 30, borderRadius: 15, backgroundColor: t.colors.surface, alignItems: "center", justifyContent: "center" },
  pickInfo: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 12 },
  pickTitle: { fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onBrand },
  pickMeta: { fontFamily: fonts.bodyMedium, fontSize: 11, color: "rgba(255,255,255,0.9)", marginTop: 3 },
  pickPrice: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.onBrand, marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(10,10,11,0.4)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, maxHeight: "70%" },
  modalHandle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: t.colors.borderStrong, marginBottom: 16 },
  modalTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface, marginBottom: 8 },
  cityRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  cityLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  cityName: { fontFamily: fonts.bodyMedium, fontSize: 16, color: t.colors.onSurface },
  cityNameActive: { fontFamily: fonts.bodyBold, color: t.colors.brand },
}));
