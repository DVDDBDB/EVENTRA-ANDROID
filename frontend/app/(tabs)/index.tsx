import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TextInput, FlatList, RefreshControl, Pressable } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { MagnifyingGlass, X, Sparkle, Ticket } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { EventItem, Recommendation } from "@/src/types";
import { formatShortDate } from "@/src/format";
import EventCard from "@/src/components/EventCard";
import CategoryChips from "@/src/components/CategoryChips";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Discover() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("All");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: catData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ categories: string[] }>("/categories"),
  });

  const eventsQuery = useQuery({
    queryKey: ["events", category, debounced],
    queryFn: () => {
      const params = new URLSearchParams();
      if (category !== "All") params.append("category", category);
      if (debounced) params.append("q", debounced);
      const qs = params.toString();
      return api.get<{ events: EventItem[] }>(`/events${qs ? `?${qs}` : ""}`);
    },
  });

  const recoQuery = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api.get<{ recommendations: Recommendation[] }>("/recommendations"),
  });

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const favSet = useMemo(() => new Set(favQuery.data?.event_ids ?? []), [favQuery.data]);

  const showReco = category === "All" && !debounced;
  const events = eventsQuery.data?.events ?? [];

  const header = useMemo(
    () => (
      <View>
        {showReco && recoQuery.data?.recommendations?.length ? (
          <View style={styles.recoSection}>
            <View style={styles.sectionHead}>
              <Sparkle size={18} color={colors.brand} weight="fill" />
              <Text style={styles.sectionTitle}>For you · AI picks</Text>
            </View>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={recoQuery.data.recommendations}
              keyExtractor={(r) => r.event.event_id}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}
              renderItem={({ item }) => (
                <Pressable
                  testID={`reco-${item.event.event_id}`}
                  style={styles.recoCard}
                  onPress={() => router.push(`/event/${item.event.event_id}`)}
                >
                  <Image source={{ uri: item.event.image_url }} style={styles.recoImg} contentFit="cover" />
                  <View style={styles.recoBody}>
                    <Text style={styles.recoName} numberOfLines={1}>
                      {item.event.title}
                    </Text>
                    <Text style={styles.recoDate}>{formatShortDate(item.event.date)} · {item.event.city}</Text>
                    <View style={styles.recoReasonBox}>
                      <Text style={styles.recoReason} numberOfLines={2}>
                        ✦ {item.reason}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              )}
            />
          </View>
        ) : null}
        <View style={styles.listTitleRow}>
          <Text style={styles.listTitle}>
            {debounced ? `Results for "${debounced}"` : category === "All" ? "All events" : category}
          </Text>
          <Text style={styles.count}>{events.length}</Text>
        </View>
      </View>
    ),
    [showReco, recoQuery.data, events.length, debounced, category, styles, router]
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoMark}>
            <Ticket size={16} color={colors.onBrand} weight="fill" />
          </View>
          <Text style={styles.brand}>Eventra</Text>
        </View>
        <View style={styles.searchBar}>
          <MagnifyingGlass size={18} color={colors.muted} weight="bold" />
          <TextInput
            testID="search-input"
            value={search}
            onChangeText={setSearch}
            placeholder="Search events, venues, cities"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {search ? (
            <Pressable testID="clear-search" onPress={() => setSearch("")} hitSlop={10}>
              <X size={18} color={colors.muted} weight="bold" />
            </Pressable>
          ) : null}
        </View>
      </View>

      <CategoryChips
        categories={catData?.categories ?? []}
        selected={category}
        onSelect={setCategory}
      />

      {eventsQuery.isLoading ? (
        <LoadingView label="Loading events" />
      ) : eventsQuery.isError ? (
        <ErrorView onRetry={() => eventsQuery.refetch()} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.event_id}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <EventCard
              event={item}
              favorited={favSet.has(item.event_id)}
              onToggleFavorite={() => toggleFav.mutate(item.event_id)}
              onPress={() => router.push(`/event/${item.event_id}`)}
            />
          )}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={eventsQuery.isFetching && !eventsQuery.isLoading}
              onRefresh={() => {
                eventsQuery.refetch();
                recoQuery.refetch();
                favQuery.refetch();
              }}
              tintColor={colors.brand}
            />
          }
          ListEmptyComponent={
            <View style={{ paddingTop: 40 }}>
              <EmptyView title="No events found" subtitle="Try a different category or search term." />
            </View>
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  logoMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  brand: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onSurface },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    paddingHorizontal: 16,
    height: 48,
    backgroundColor: t.colors.surface,
  },
  searchInput: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  recoSection: { marginBottom: 24, marginHorizontal: -20 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 20, marginBottom: 14 },
  sectionTitle: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  recoCard: { width: 240, borderRadius: t.radius.xl, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, overflow: "hidden" },
  recoImg: { width: "100%", height: 120, backgroundColor: t.colors.surfaceTertiary },
  recoBody: { padding: 14, gap: 6 },
  recoName: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  recoDate: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  recoReasonBox: { backgroundColor: t.colors.brandSoft, borderRadius: t.radius.sm, paddingHorizontal: 10, paddingVertical: 7, marginTop: 2 },
  recoReason: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.brand, minHeight: 30 },
  listTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  listTitle: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  count: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.muted, backgroundColor: t.colors.surfaceSecondary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: t.radius.pill },
}));
