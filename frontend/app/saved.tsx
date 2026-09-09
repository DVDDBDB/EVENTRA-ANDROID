import React from "react";
import { View, Text, FlatList, Pressable, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "phosphor-react-native";
import EventCard from "@/src/components/EventCard";
import { LoadingView, ErrorView, EmptyView } from "@/src/components/StateViews";
import { useFavorites, useToggleFavorite } from "@/src/hooks/useFavorites";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Saved() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const favQuery = useFavorites();
  const toggleFav = useToggleFavorite();
  const events = favQuery.data?.events ?? [];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.title}>Saved events</Text>
      </View>

      {favQuery.isLoading ? (
        <LoadingView label="Loading saved events" />
      ) : favQuery.isError ? (
        <ErrorView onRetry={() => favQuery.refetch()} />
      ) : events.length === 0 ? (
        <EmptyView
          title="No saved events yet"
          subtitle="Tap the heart on any event to save it here for later."
          ctaLabel="Explore events"
          onCta={() => router.push("/(tabs)/explore")}
        />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.event_id}
          renderItem={({ item }) => (
            <EventCard
              event={item}
              favorited
              onToggleFavorite={() => toggleFav.mutate(item.event_id)}
              onPress={() => router.push(`/event/${item.event_id}`)}
            />
          )}
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={favQuery.isFetching && !favQuery.isLoading} onRefresh={() => favQuery.refetch()} tintColor={colors.brand} />
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  title: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
}));
