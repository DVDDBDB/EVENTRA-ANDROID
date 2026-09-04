import React, { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GoogleLogo, Ticket, Sparkle, EnvelopeSimple, Lock, User as UserIcon } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import AppButton from "@/src/components/BrutalButton";
import { makeStyles, fonts, colors } from "@/src/theme";
import { ApiError } from "@/src/api/client";

const HERO =
  "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2OTV8MHwxfHNlYXJjaHw0fHxsaXZlJTIwbXVzaWMlMjBjb25jZXJ0JTIwY3Jvd2R8ZW58MHx8fHwxNzg4NTE2NTYyfDA&ixlib=rb-4.1.0&q=85";

export default function Login() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { loginEmail, registerEmail, loginGoogle } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password.trim() || (mode === "register" && !name.trim())) {
      toast.show("Please fill in all fields", "error");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") await loginEmail(email.trim(), password);
      else await registerEmail(email.trim(), password, name.trim());
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Authentication failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setGoogleBusy(true);
    try {
      await loginGoogle();
    } catch {
      toast.show("Google sign-in failed", "error");
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Image source={{ uri: HERO }} style={styles.heroImg} contentFit="cover" />
          <LinearGradient
            colors={["rgba(10,10,11,0.25)", "rgba(10,10,11,0.55)", "rgba(250,250,250,1)"]}
            locations={[0, 0.55, 1]}
            style={styles.heroScrim}
          />
          <View style={[styles.heroContent, { paddingTop: insets.top + 20 }]}>
            <View style={styles.logoRow}>
              <View style={styles.logoMark}>
                <Ticket size={18} color={colors.onBrand} weight="fill" />
              </View>
              <Text style={styles.logoText}>Eventra</Text>
            </View>
            <View style={styles.spacer} />
            <View style={styles.badge}>
              <Sparkle size={13} color={colors.brand} weight="fill" />
              <Text style={styles.badgeText}>AI-first events platform</Text>
            </View>
            <Text style={styles.headline}>Book unforgettable experiences in seconds.</Text>
            <Text style={styles.tagline}>Discover with AI, pay securely, carry your ticket in your pocket.</Text>
          </View>
        </View>

        <View style={styles.form}>
          <Text style={styles.formTitle}>{mode === "login" ? "Welcome back" : "Create your account"}</Text>

          <View style={styles.tabs}>
            <Pressable
              testID="tab-login"
              onPress={() => setMode("login")}
              style={[styles.tab, mode === "login" && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === "login" && styles.tabTextActive]}>Sign in</Text>
            </Pressable>
            <Pressable
              testID="tab-register"
              onPress={() => setMode("register")}
              style={[styles.tab, mode === "register" && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === "register" && styles.tabTextActive]}>Sign up</Text>
            </Pressable>
          </View>

          {mode === "register" && (
            <View style={styles.field}>
              <Text style={styles.label}>Name</Text>
              <View style={styles.inputWrap}>
                <UserIcon size={18} color={colors.muted} weight="bold" />
                <TextInput
                  testID="input-name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  autoCapitalize="words"
                />
              </View>
            </View>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.inputWrap}>
              <EnvelopeSimple size={18} color={colors.muted} weight="bold" />
              <TextInput
                testID="input-email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrap}>
              <Lock size={18} color={colors.muted} weight="bold" />
              <TextInput
                testID="input-password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
                style={styles.input}
                secureTextEntry
              />
            </View>
          </View>

          <View style={{ marginTop: 10 }}>
            <AppButton
              testID="submit-button"
              label={mode === "login" ? "Log in" : "Create account"}
              onPress={submit}
              loading={busy}
            />
          </View>

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.orText}>OR</Text>
            <View style={styles.line} />
          </View>

          <AppButton
            testID="google-button"
            label="Continue with Google"
            variant="outline"
            onPress={google}
            loading={googleBusy}
            icon={<GoogleLogo size={18} color={colors.onSurface} weight="bold" />}
          />

          <Text style={styles.switchText}>
            {mode === "login" ? "New here? " : "Already have an account? "}
            <Text
              testID="switch-mode"
              style={styles.switchLink}
              onPress={() => setMode(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Create an account" : "Log in"}
            </Text>
          </Text>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  hero: { height: 380, backgroundColor: "#000" },
  heroImg: { width: "100%", height: "100%", position: "absolute" },
  heroScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  heroContent: { flex: 1, paddingHorizontal: 24, paddingBottom: 24 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: t.colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: t.colors.onBrand, fontFamily: fonts.headingBold, fontSize: 22 },
  spacer: { flex: 1 },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: t.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: t.radius.pill,
    marginBottom: 14,
  },
  badgeText: { color: t.colors.onSurface, fontFamily: fonts.bodyBold, fontSize: 12 },
  headline: { color: t.colors.onBrand, fontFamily: fonts.headingBold, fontSize: 34, lineHeight: 38 },
  tagline: { color: "rgba(255,255,255,0.9)", fontFamily: fonts.bodyMedium, fontSize: 14, marginTop: 10 },
  form: { paddingHorizontal: 24, paddingTop: 8 },
  formTitle: { fontFamily: fonts.headingBold, fontSize: 26, color: t.colors.onSurface, marginBottom: 16 },
  tabs: {
    flexDirection: "row",
    backgroundColor: t.colors.surfaceSecondary,
    borderRadius: t.radius.pill,
    padding: 4,
    marginBottom: 20,
  },
  tab: { flex: 1, height: 40, alignItems: "center", justifyContent: "center", borderRadius: t.radius.pill },
  tabActive: { backgroundColor: t.colors.surface, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  tabText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.muted },
  tabTextActive: { color: t.colors.onSurface, fontFamily: fonts.bodyBold },
  field: { marginBottom: 14 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong, marginBottom: 7 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.md,
    paddingHorizontal: 14,
    backgroundColor: t.colors.surface,
  },
  input: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 18, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: t.colors.border },
  orText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  switchText: { fontFamily: fonts.bodyRegular, fontSize: 14, color: t.colors.muted, textAlign: "center", marginTop: 20 },
  switchLink: { fontFamily: fonts.bodyBold, color: t.colors.brand },
}));
