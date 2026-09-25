import React, { useState } from "react";
import { View, Text, TextInput, Pressable, Modal, FlatList, ActivityIndicator, Linking, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { ArrowLeft, Camera, CaretDown, MapPin, Check, X } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { api, resolveImageUrl, ApiError } from "@/src/api/client";
import AppButton from "@/src/components/BrutalButton";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function EditProfile() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, updateProfile, uploadAvatar } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [cityOpen, setCityOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const { data: cityData } = useQuery({
    queryKey: ["cities"],
    queryFn: () => api.get<{ cities: string[] }>("/cities"),
  });

  const initials = (user?.name || user?.email || "?").slice(0, 2).toUpperCase();
  const avatarUrl = resolveImageUrl(user?.picture);

  const pickPhoto = async () => {
    const perm = await ImagePicker.getMediaLibraryPermissionsAsync();
    let status = perm.status;
    let canAskAgain = perm.canAskAgain;
    if (status !== "granted") {
      const req = await ImagePicker.requestMediaLibraryPermissionsAsync();
      status = req.status;
      canAskAgain = req.canAskAgain;
    }
    if (status !== "granted") {
      if (!canAskAgain) {
        toast.show("Enable photo access in Settings to change your picture", "error");
        setTimeout(() => Linking.openSettings(), 800);
      } else {
        toast.show("Photo access is needed to set a profile picture", "error");
      }
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    const name = asset.fileName || `avatar_${Date.now()}.jpg`;
    const type = asset.mimeType || "image/jpeg";
    setUploading(true);
    try {
      await uploadAvatar({ uri: asset.uri, name, type });
      toast.show("Profile photo updated", "success");
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not upload photo", "error");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (name.trim().length < 2) {
      toast.show("Please enter your name", "error");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), city: city.trim() });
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
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
            {uploading && (
              <View style={styles.avatarLoading}>
                <ActivityIndicator color={colors.onBrand} />
              </View>
            )}
          </View>
          <Pressable testID="change-photo" style={styles.cameraBtn} onPress={pickPhoto} disabled={uploading}>
            <Camera size={18} color={colors.onBrand} weight="fill" />
          </Pressable>
        </View>
        <Pressable onPress={pickPhoto} disabled={uploading}>
          <Text style={styles.changeText}>Change photo</Text>
        </Pressable>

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

        <Text style={styles.label}>City</Text>
        <Pressable testID="city-select" style={styles.selectRow} onPress={() => setCityOpen(true)}>
          <MapPin size={18} color={colors.brand} weight="fill" />
          <Text style={[styles.selectText, !city && styles.selectPlaceholder]}>
            {city || "Select your city"}
          </Text>
          <CaretDown size={16} color={colors.muted} weight="bold" />
        </Pressable>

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

      <Modal visible={cityOpen} transparent animationType="slide" onRequestClose={() => setCityOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setCityOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Select city</Text>
            <Pressable onPress={() => setCityOpen(false)} hitSlop={8}>
              <X size={22} color={colors.onSurface} weight="bold" />
            </Pressable>
          </View>
          <FlatList
            data={cityData?.cities ?? []}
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
                  <Text style={[styles.cityText, active && styles.cityTextActive]}>{item}</Text>
                  {active && <Check size={18} color={colors.brand} weight="bold" />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  avatarWrap: { alignSelf: "center", marginTop: 8 },
  avatar: { width: 108, height: 108, borderRadius: 54, backgroundColor: t.colors.brandPrimary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: { fontFamily: fonts.headingBold, fontSize: 40, color: t.colors.onBrand },
  avatarLoading: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" },
  cameraBtn: { position: "absolute", right: -2, bottom: -2, width: 38, height: 38, borderRadius: 19, backgroundColor: t.colors.accent, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: t.colors.background },
  changeText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.brand, textAlign: "center", marginTop: 12, marginBottom: 12 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong, marginBottom: 8, marginTop: 16 },
  input: { height: 54, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  selectRow: { flexDirection: "row", alignItems: "center", gap: 12, height: 54, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, backgroundColor: t.colors.surface },
  selectText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  selectPlaceholder: { color: t.colors.muted },
  emailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 20 },
  emailLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.muted },
  emailValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.onSurface },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(23,19,52,0.4)" },
  sheet: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16, maxHeight: "70%" },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface },
  cityRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  cityText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: t.colors.onSurface },
  cityTextActive: { fontFamily: fonts.bodyBold, color: t.colors.brand },
}));
