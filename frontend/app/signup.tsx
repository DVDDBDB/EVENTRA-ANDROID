import React, { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { GoogleLogo, CaretDown, User as UserIcon, EnvelopeSimple, Phone, Check } from "phosphor-react-native";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import AppButton from "@/src/components/BrutalButton";
import BrandMark from "@/src/components/BrandMark";
import AuthBackground from "@/src/components/AuthBackground";
import { useGoogleSignIn } from "@/src/hooks/useGoogleSignIn";
import { makeStyles, fonts } from "@/src/theme";
import { ApiError } from "@/src/api/client";

const ICON = "rgba(255,255,255,0.72)";
const PLACEHOLDER = "rgba(255,255,255,0.5)";

export default function SignUp() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { requestOtp, verifyOtp, loginGoogleIdToken } = useAuth();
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
      await promptAsync();
    } catch (e: any) {
      setGoogleBusy(false);
      const msg = e?.message || "Google sign-in failed";
      if (!/cancel/i.test(`${e?.code} ${msg}`)) {
        toast.show(`Google sign-in failed${e?.code ? ` [${e.code}]` : ""}: ${msg}`, "error");
      }
    }
  };

  const onGoogleToken = async (idToken: string) => {
    try {
      await loginGoogleIdToken(idToken, "customer");
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Google sign-up failed", "error");
    } finally {
      setGoogleBusy(false);
    }
  };
  const { promptAsync } = useGoogleSignIn(onGoogleToken);

  return (
    <AuthBackground>
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, paddingHorizontal: 28 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoRow}>
          <BrandMark height={40} />
          <Text style={styles.logoWord}>EventVexa</Text>
        </View>
        <Text style={styles.script}>More events, brighter tomorrows</Text>

        <Text style={styles.headline}>Create your account</Text>
        <Text style={styles.subhead}>Join EventVexa and be part of unforgettable experiences.</Text>

        {!otpStep ? (
          <>
            <Text style={styles.label}>Full name</Text>
            <View style={styles.inputWrap}>
              <UserIcon size={18} color={ICON} weight="bold" />
              <TextInput
                testID="input-name-signup"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Rohan Mehta"
                placeholderTextColor={PLACEHOLDER}
                style={styles.inputFlex}
                autoCapitalize="words"
              />
            </View>

            <Text style={[styles.label, { marginTop: 16 }]}>Mobile number</Text>
            <View style={styles.mobileRow}>
              <View style={styles.prefix}>
                <Phone size={16} color={ICON} weight="bold" />
                <Text style={styles.prefixText}>+91</Text>
                <CaretDown size={14} color={ICON} weight="bold" />
              </View>
              <TextInput
                testID="input-mobile-signup"
                value={mobile}
                onChangeText={setMobile}
                placeholder="e.g. 98765 43210"
                placeholderTextColor={PLACEHOLDER}
                style={[styles.input, styles.mobileInput]}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </View>

            <Text style={[styles.label, { marginTop: 16 }]}>Email address</Text>
            <View style={styles.inputWrap}>
              <EnvelopeSimple size={18} color={ICON} weight="bold" />
              <TextInput
                testID="input-email-signup"
                value={email}
                onChangeText={setEmail}
                placeholder="e.g. rohan@mehta.com"
                placeholderTextColor={PLACEHOLDER}
                style={styles.inputFlex}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <Pressable testID="agree-checkbox" style={styles.agreeRow} onPress={() => setAgree((a) => !a)}>
              <View style={[styles.checkbox, agree && styles.checkboxOn]}>
                {agree && <Check size={14} color="#FFFFFF" weight="bold" />}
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
              placeholderTextColor={PLACEHOLDER}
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
          icon={<GoogleLogo size={18} color="#171334" weight="bold" />}
        />

        <Text style={styles.footerText}>
          Already have an account?{" "}
          <Text testID="go-login" style={styles.link} onPress={() => router.back()}>
            Log in
          </Text>
        </Text>
      </KeyboardAwareScrollView>
    </AuthBackground>
  );
}

const useStyles = makeStyles((t) => ({
  logoRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  logoWord: { fontFamily: fonts.headingBold, fontSize: 24, color: "#FFFFFF" },
  script: { fontFamily: fonts.serifMedium, fontSize: 18, lineHeight: 22, color: t.colors.accent, marginTop: 10, marginBottom: 20, fontStyle: "italic", textAlign: "center" },
  headline: { fontFamily: fonts.serifBold, fontSize: 34, lineHeight: 40, color: "#FFFFFF" },
  subhead: { fontFamily: fonts.bodyMedium, fontSize: 15, color: "rgba(255,255,255,0.72)", marginTop: 6, marginBottom: 22, lineHeight: 21 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: "rgba(255,255,255,0.85)", marginBottom: 8 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, height: 54, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, paddingHorizontal: 14, backgroundColor: "rgba(255,255,255,0.10)" },
  inputFlex: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: "#FFFFFF" },
  mobileRow: { flexDirection: "row", gap: 10 },
  prefix: { flexDirection: "row", alignItems: "center", gap: 6, height: 54, paddingHorizontal: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, backgroundColor: "rgba(255,255,255,0.10)" },
  prefixText: { fontFamily: fonts.bodyBold, fontSize: 15, color: "#FFFFFF" },
  input: { height: 54, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: "#FFFFFF", backgroundColor: "rgba(255,255,255,0.10)" },
  mobileInput: { flex: 1 },
  otpInput: { letterSpacing: 6, fontFamily: fonts.bodyBold, fontSize: 18 },
  agreeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.4)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.10)" },
  checkboxOn: { backgroundColor: t.colors.brandPrimary, borderColor: t.colors.brandPrimary },
  agreeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: "rgba(255,255,255,0.85)" },
  link: { fontFamily: fonts.bodyBold, color: t.colors.accent },
  resendRow: { alignItems: "center", marginTop: 16 },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 20, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.2)" },
  orText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: "rgba(255,255,255,0.6)" },
  footerText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: "rgba(255,255,255,0.7)", textAlign: "center", marginTop: 20 },
}));
