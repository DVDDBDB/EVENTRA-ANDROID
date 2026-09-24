import React from "react";
import { Pressable, View, Text, Share, Platform } from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Heart, ShareNetwork, CalendarBlank, MapPin, Star, Ticket } from "phosphor-react-native";
import { makeStyles, fonts, colors } from "@/src/theme";
import { EventItem } from "@/src/types";
import { formatShortDate, formatPriceOnwards } from "@/src/format";

export default function EventCard({
  event,
  onPress,
  favorited,
  onToggleFavorite,
  reason,
}: {
  event: EventItem;
  onPress: () => void;
  favorited?: boolean;
  onToggleFavorite?: () => void;
  reason?: string;
}) {
  const styles = useStyles();

  const handleShare = async () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    try {
      await Share.share({
        message: `Check out "${event.title}" on EventVexa — ${formatShortDate(event.date)} at ${event.venue}, ${event.city}.`,
      });
    } catch {}
  };

  const handleFav = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onToggleFavorite?.();
  };

  return (
    <Pressable
      testID={`event-card-${event.event_id}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: event.image_url }} style={styles.image} contentFit="cover" transition={200} />
        {event.featured ? (
          <View style={styles.featured}>
            <Ticket size={13} color={colors.onBrand} weight="fill" />
            <Text style={styles.featuredText}>Featured</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          {onToggleFavorite ? (
            <Pressable testID={`fav-${event.event_id}`} onPress={handleFav} hitSlop={8} style={styles.circleBtn}>
              <Heart
                size={18}
                color={favorited ? colors.brand : colors.onOverlay}
                weight={favorited ? "fill" : "regular"}
              />
            </Pressable>
          ) : null}
          <Pressable testID={`share-${event.event_id}`} onPress={handleShare} hitSlop={8} style={styles.circleBtn}>
            <ShareNetwork size={18} color={colors.onOverlay} weight="regular" />
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <CalendarBlank size={14} color={colors.muted} weight="bold" />
            <Text style={styles.metaText}>{formatShortDate(event.date)}</Text>
          </View>
          <View style={styles.metaItem}>
            <MapPin size={14} color={colors.muted} weight="bold" />
            <Text style={styles.metaText} numberOfLines={1}>
              {event.city}
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.price}>{formatPriceOnwards(event.price, event.currency)}</Text>
          {event.rating > 0 ? (
            <View style={styles.rating}>
              <Star size={14} color={colors.star} weight="fill" />
              <Text style={styles.ratingText}>
                {event.rating.toFixed(1)} <Text style={styles.ratingCount}>({event.rating_count})</Text>
              </Text>
            </View>
          ) : null}
        </View>

        {reason ? (
          <View style={styles.reason}>
            <Text style={styles.reasonText} numberOfLines={2}>
              ✦ {reason}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.xl,
    borderWidth: 1,
    borderColor: t.colors.border,
    overflow: "hidden",
    marginBottom: 16,
  },
  pressed: { opacity: 0.95, transform: [{ scale: 0.995 }] },
  imageWrap: { width: "100%", height: 200, backgroundColor: t.colors.surfaceTertiary },
  image: { width: "100%", height: "100%" },
  featured: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: t.colors.brandPrimary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: t.radius.pill,
  },
  featuredText: { color: t.colors.onBrand, fontFamily: fonts.bodyBold, fontSize: 12 },
  actions: { position: "absolute", top: 12, right: 12, flexDirection: "row", gap: 8 },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: t.colors.overlay,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.headingSemibold, fontSize: 19, color: t.colors.onSurface },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
  metaText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  price: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  rating: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.onSurface },
  ratingCount: { fontFamily: fonts.bodyRegular, color: t.colors.muted },
  reason: {
    marginTop: 6,
    backgroundColor: t.colors.brandSoft,
    borderRadius: t.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  reasonText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.brand },
}));
