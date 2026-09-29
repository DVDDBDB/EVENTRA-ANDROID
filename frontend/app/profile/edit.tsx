import React, { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { ApiError } from "@/src/api/client";
import AppButton from "@/src/components/BrutalButton";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function EditProfile() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, updateProfile } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);

  const initials = (user?.name || user?.email || "?").slice(0, 2).toUpperCase();

  const save = async () => {
    if (name.trim().length < 2) {
      toast.show("Please enter your name", "error");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim() });
      toast.show("Profile updated", "success");
      setTimeout(() => router.back(), 300);
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Edit profile</Text>
      </View>

      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        <Text style={styles.label}>Full name</Text>
        <TextInput
          testID="input-name"
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoCapitalize="words"
        />

        <View style={styles.emailRow}>
          <Text style={styles.emailLabel}>Email</Text>
          <Text style={styles.emailValue}>{user?.email || "—"}</Text>
        </View>
        {user?.mobile ? (
          <View style={styles.emailRow}>
            <Text style={styles.emailLabel}>Mobile</Text>
            <Text style={styles.emailValue}>{user.mobile}</Text>
          </View>
        ) : null}

        <View style={{ marginTop: 28 }}>
          <AppButton testID="save-profile" label="Save changes" onPress={save} loading={saving} />
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  avatarWrap: { alignSelf: "center", marginTop: 8, marginBottom: 12 },
  avatar: { width: 108, height: 108, borderRadius: 54, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarText: { fontFamily: fonts.headingBold, fontSize: 40, color: t.colors.onBrand },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong, marginBottom: 8, marginTop: 16 },
  input: { height: 54, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  emailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 20 },
  emailLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.muted },
  emailValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.onSurface },
}));
