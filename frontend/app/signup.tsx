import React, { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { GoogleLogo, CaretDown, User as UserIcon, EnvelopeSimple, Phone, Check } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import AppButton from "@/src/components/BrutalButton";
import BrandMark from "@/src/components/BrandMark";
import { makeStyles, fonts, colors } from "@/src/theme";
import { ApiError } from "@/src/api/client";

const BANNER =
  "https://images.unsplash.com/photo-1583316174775-bd6dc0e9f298?crop=entropy&cs=srgb&fm=jpg&q=85&w=600";

export default function SignUp() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { requestOtp, verifyOtp, loginGoogle } = useAuth();
  const toast = useToast();

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const createAccount = async () => {
    if (name.trim().length < 2) return toast.show("Please enter your full name", "error");
    if (mobile.trim().length < 10) return toast.show("Enter a valid 10-digit mobile number", "error");
    if (!email.trim() || !email.includes("@")) return toast.show("Enter a valid email address", "error");
    if (!agree) return toast.show("Please accept the Terms & Privacy Policy", "error");
    setBusy(true);
    try {
      const res = await requestOtp(mobile.trim());
      setOtpStep(true);
      if (res.dev_mode && res.dev_otp) toast.show(`Demo OTP: ${res.dev_otp} (SMS not configured)`, "info");
      else toast.show("OTP sent to your mobile", "success");
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not send OTP", "error");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (otp.trim().length < 4) return toast.show("Enter the code you received", "error");
    setBusy(true);
    try {
      await verifyOtp(mobile.trim(), otp.trim(), name.trim(), email.trim());
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Invalid code", "error");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setGoogleBusy(true);
    try {
      await loginGoogle();
    } catch {
      toast.show("Google sign-up failed", "error");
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
        {/* Brand banner */}
        <View style={[styles.banner, { paddingTop: insets.top + 12 }]}>
          <Image source={{ uri: BANNER }} style={styles.bannerImg} contentFit="cover" />
          <LinearGradient
            colors={["rgba(250,250,250,1)", "rgba(250,250,250,0.75)", "rgba(250,250,250,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.bannerScrim}
          />
          <View style={styles.bannerContent}>
            <View style={styles.logoRow}>
              <View style={styles.logoChip}>
                <BrandMark height={20} />
              </View>
              <Text style={styles.logoText}>EventVexa</Text>
            </View>
            <Text style={styles.script}>More events,{"\n"}brighter tomorrows</Text>
          </View>
        </View>

        <View style={styles.form}>
          <Text style={styles.headline}>Create your account</Text>
          <Text style={styles.subhead}>Join EventVexa and be part of unforgettable experiences.</Text>

          {!otpStep ? (
            <>
              <Text style={styles.label}>Full name</Text>
              <View style={styles.inputWrap}>
                <UserIcon size={18} color={colors.muted} weight="bold" />
                <TextInput
                  testID="input-name-signup"
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Rohan Mehta"
                  placeholderTextColor={colors.muted}
                  style={styles.inputFlex}
                  autoCapitalize="words"
                />
              </View>

              <Text style={[styles.label, { marginTop: 16 }]}>Mobile number</Text>
              <View style={styles.mobileRow}>
                <View style={styles.prefix}>
                  <Phone size={16} color={colors.mutedStrong} weight="bold" />
                  <Text style={styles.prefixText}>+91</Text>
                  <CaretDown size={14} color={colors.mutedStrong} weight="bold" />
                </View>
                <TextInput
                  testID="input-mobile-signup"
                  value={mobile}
                  onChangeText={setMobile}
                  placeholder="e.g. 98765 43210"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.mobileInput]}
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>

              <Text style={[styles.label, { marginTop: 16 }]}>Email address</Text>
              <View style={styles.inputWrap}>
                <EnvelopeSimple size={18} color={colors.muted} weight="bold" />
                <TextInput
                  testID="input-email-signup"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="e.g. rohan@mehta.com"
                  placeholderTextColor={colors.muted}
                  style={styles.inputFlex}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              <Pressable testID="agree-checkbox" style={styles.agreeRow} onPress={() => setAgree((a) => !a)}>
                <View style={[styles.checkbox, agree && styles.checkboxOn]}>
                  {agree && <Check size={14} color={colors.onBrand} weight="bold" />}
                </View>
                <Text style={styles.agreeText}>
                  I agree to the <Text style={styles.link}>Terms</Text> & <Text style={styles.link}>Privacy Policy</Text>
                </Text>
              </Pressable>

              <View style={{ marginTop: 16 }}>
                <AppButton testID="create-account" label="Create account" onPress={createAccount} loading={busy} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>Enter OTP sent to +91 {mobile}</Text>
              <TextInput
                testID="input-otp-signup"
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit code"
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.otpInput]}
                keyboardType="number-pad"
                maxLength={6}
              />
              <View style={{ marginTop: 20 }}>
                <AppButton testID="verify-otp-signup" label="Verify & create account" onPress={verify} loading={busy} />
              </View>
              <Pressable style={styles.resendRow} onPress={() => { setOtpStep(false); setOtp(""); }}>
                <Text style={styles.link}>Edit details or resend</Text>
              </Pressable>
            </>
          )}

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.orText}>or continue with</Text>
            <View style={styles.line} />
          </View>

          <AppButton
            testID="google-button"
            label="Sign up with Google"
            variant="outline"
            onPress={google}
            loading={googleBusy}
            icon={<GoogleLogo size={18} color={colors.onSurface} weight="bold" />}
          />

          <Text style={styles.footerText}>
            Already have an account?{" "}
            <Text testID="go-login" style={styles.link} onPress={() => router.back()}>
              Log in
            </Text>
          </Text>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  banner: { height: 170, backgroundColor: t.colors.background },
  bannerImg: { position: "absolute", right: 0, top: 0, bottom: 0, width: "70%", height: "100%" },
  bannerScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  bannerContent: { flex: 1, paddingHorizontal: 28, justifyContent: "center" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoChip: { paddingHorizontal: 8, paddingVertical: 7, borderRadius: 10, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  logoText: { fontFamily: fonts.headingBold, fontSize: 26, color: t.colors.onSurface },
  script: { fontFamily: fonts.serifMedium, fontSize: 20, lineHeight: 24, color: t.colors.brand, marginTop: 12, fontStyle: "italic" },
  form: { paddingHorizontal: 28, paddingTop: 8 },
  headline: { fontFamily: fonts.serifBold, fontSize: 34, lineHeight: 40, color: t.colors.onSurface },
  subhead: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.muted, marginTop: 6, marginBottom: 22, lineHeight: 21 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong, marginBottom: 8 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, height: 54, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, backgroundColor: t.colors.surface },
  inputFlex: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  mobileRow: { flexDirection: "row", gap: 10 },
  prefix: { flexDirection: "row", alignItems: "center", gap: 6, height: 54, paddingHorizontal: 14, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, backgroundColor: t.colors.surface },
  prefixText: { fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  input: { height: 54, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  mobileInput: { flex: 1 },
  otpInput: { letterSpacing: 6, fontFamily: fonts.bodyBold, fontSize: 18 },
  agreeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: t.colors.borderStrong, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surface },
  checkboxOn: { backgroundColor: t.colors.brandPrimary, borderColor: t.colors.brandPrimary },
  agreeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.mutedStrong },
  link: { fontFamily: fonts.bodyBold, color: t.colors.brand },
  resendRow: { alignItems: "center", marginTop: 16 },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 20, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: t.colors.border },
  orText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted },
  footerText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.muted, textAlign: "center", marginTop: 20 },
}));
