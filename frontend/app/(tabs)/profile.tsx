import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SignOut, Check, Heart, Sparkle } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { useFavorites } from "@/src/hooks/useFavorites";
import AppButton from "@/src/components/BrutalButton";
import { api } from "@/src/api/client";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function Profile() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { user, logout, updateInterests } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: catData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ categories: string[] }>("/categories"),
  });
  const favQuery = useFavorites();

  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setInterests(user?.interests ?? []);
  }, [user]);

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

  const initials = (user?.name || user?.email || "?").slice(0, 2).toUpperCase();
  const savedCount = favQuery.data?.event_ids?.length ?? 0;
  const dirty = JSON.stringify([...interests].sort()) !== JSON.stringify([...(user?.interests ?? [])].sort());

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 }}
      >
        <View style={styles.card}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {user?.name || "Guest"}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email}
            </Text>
            <View style={styles.providerTag}>
              <Text style={styles.providerText}>
                {user?.auth_provider === "google" ? "Google account" : "Email account"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Heart size={20} color={colors.brand} weight="fill" />
            <Text style={styles.statValue}>{savedCount}</Text>
            <Text style={styles.statLabel}>Saved</Text>
          </View>
          <View style={styles.statCard}>
            <Sparkle size={20} color={colors.brand} weight="fill" />
            <Text style={styles.statValue}>{interests.length}</Text>
            <Text style={styles.statLabel}>Interests</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Your interests</Text>
        <Text style={styles.sectionSub}>Pick categories to personalize your AI recommendations.</Text>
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
                {active && <Check size={14} color={colors.onBrand} weight="bold" />}
                <Text style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextIdle]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>

        {dirty && (
          <View style={{ marginTop: 16 }}>
            <AppButton label="Save interests" onPress={save} loading={saving} testID="save-interests" />
          </View>
        )}

        <View style={{ marginTop: 28 }}>
          <AppButton
            label="Sign out"
            variant="outline"
            onPress={logout}
            testID="logout-button"
            icon={<SignOut size={18} color={colors.onSurface} weight="bold" />}
          />
        </View>

        <Text style={styles.footer}>Eventra · v1.0</Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  card: { flexDirection: "row", gap: 14, borderRadius: t.radius.xl, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, padding: 18, alignItems: "center", marginBottom: 16 },
  avatar: { width: 64, height: 64, borderRadius: 20, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.headingBold, fontSize: 24, color: t.colors.onBrand },
  name: { fontFamily: fonts.headingBold, fontSize: 21, color: t.colors.onSurface },
  email: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted, marginTop: 2 },
  providerTag: { alignSelf: "flex-start", backgroundColor: t.colors.brandSoft, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 8 },
  providerText: { fontFamily: fonts.bodyBold, fontSize: 11, color: t.colors.brand },
  statRow: { flexDirection: "row", gap: 12, marginBottom: 28 },
  statCard: { flex: 1, alignItems: "center", gap: 4, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, paddingVertical: 16 },
  statValue: { fontFamily: fonts.headingBold, fontSize: 22, color: t.colors.onSurface },
  statLabel: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  sectionTitle: { fontFamily: fonts.headingSemibold, fontSize: 18, color: t.colors.onSurface, marginBottom: 4 },
  sectionSub: { fontFamily: fonts.bodyRegular, fontSize: 13, color: t.colors.muted, marginBottom: 16 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.colors.border, paddingHorizontal: 16, height: 40 },
  chipActive: { backgroundColor: t.colors.brandSecondary, borderColor: t.colors.brandSecondary },
  chipIdle: { backgroundColor: t.colors.surface },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  chipTextActive: { color: t.colors.onBrandSecondary },
  chipTextIdle: { color: t.colors.onSurface },
  footer: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, textAlign: "center", marginTop: 36 },
}));
