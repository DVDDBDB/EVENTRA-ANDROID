import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TextInput, FlatList, RefreshControl, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { MagnifyingGlass, X, Sparkle, CaretRight } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { vexaEventToItem, genresToCategories } from "@/src/api/adapters";
import { EventItem } from "@/src/types";
import EventCard from "@/src/components/EventCard";
import CategoryChips from "@/src/components/CategoryChips";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Explore() {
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
    queryFn: async () => genresToCategories(await api.get<any[]>("/genres")),
  });

  const eventsQuery = useQuery({
    queryKey: ["events", category, debounced],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category !== "All") params.append("genre", category);
      if (debounced) params.append("q", debounced);
      const qs = params.toString();
      const res = await api.get<{ events: any[] }>(`/events${qs ? `?${qs}` : ""}`);
      return { events: (res.events ?? []).map(vexaEventToItem) };
    },
  });

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const favSet = useMemo(() => new Set(favQuery.data?.event_ids ?? []), [favQuery.data]);

  const events = eventsQuery.data?.events ?? [];

  const header = useMemo(
    () => (
      <View>
        <Pressable testID="ai-banner" style={styles.aiBanner} onPress={() => router.push("/assistant")}>
          <View style={styles.aiIcon}>
            <Sparkle size={20} color={colors.onBrand} weight="fill" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.aiTitle}>Ask EventVexa AI</Text>
            <Text style={styles.aiSub}>Describe your perfect night — get instant picks</Text>
          </View>
          <CaretRight size={20} color={colors.muted} weight="bold" />
        </Pressable>
        <View style={styles.listTitleRow}>
          <Text style={styles.listTitle}>
            {debounced ? `Results for "${debounced}"` : category === "All" ? "All events" : category}
          </Text>
          <Text style={styles.count}>{events.length}</Text>
        </View>
      </View>
    ),
    [debounced, category, events.length, styles, router]
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.headerBar}>
        <Text style={styles.screenTitle}>Explore</Text>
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

      <CategoryChips categories={catData ?? []} selected={category} onSelect={setCategory} />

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
  headerBar: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  screenTitle: { fontFamily: fonts.headingBold, fontSize: 26, color: t.colors.onSurface, marginBottom: 12 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.colors.border, paddingHorizontal: 16, height: 48, backgroundColor: t.colors.surface },
  searchInput: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  aiBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: t.colors.brandSoft, borderRadius: t.radius.lg, padding: 14, marginBottom: 20 },
  aiIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  aiTitle: { fontFamily: fonts.headingSemibold, fontSize: 16, color: t.colors.onSurface },
  aiSub: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.mutedStrong, marginTop: 2 },
  listTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  listTitle: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface },
  count: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.muted, backgroundColor: t.colors.surfaceSecondary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: t.radius.pill },
}));
