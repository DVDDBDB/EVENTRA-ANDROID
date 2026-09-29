import React, { useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { GoogleLogo, CaretDown, EnvelopeSimple, Lock } from "phosphor-react-native";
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

export default function Login() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { loginEmail, requestOtp, verifyOtp, loginGoogleIdToken } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<"mobile" | "email">("mobile");
  const [mobile, setMobile] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const sendOtp = async () => {
    if (mobile.trim().length < 10) {
      toast.show("Enter a valid 10-digit mobile number", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await requestOtp(mobile.trim());
      setOtpStep(true);
      if (res.dev_mode && res.dev_otp) {
        toast.show(`Demo OTP: ${res.dev_otp} (SMS not configured)`, "info");
      } else {
        toast.show("OTP sent to your mobile", "success");
      }
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not send OTP", "error");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (otp.trim().length < 4) {
      toast.show("Enter the code you received", "error");
      return;
    }
    setBusy(true);
    try {
      await verifyOtp(mobile.trim(), otp.trim());
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Invalid code", "error");
    } finally {
      setBusy(false);
    }
  };

  const emailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      toast.show("Enter your email and password", "error");
      return;
    }
    setBusy(true);
    try {
      await loginEmail(email.trim(), password);
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Login failed", "error");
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
      await loginGoogleIdToken(idToken);
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Google sign-in failed", "error");
    } finally {
      setGoogleBusy(false);
    }
  };
  const { promptAsync } = useGoogleSignIn(onGoogleToken);

  return (
    <AuthBackground>
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{ paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 28, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoRow}>
          <BrandMark height={54} />
          <Text style={styles.logoWord}>EventVexa</Text>
        </View>

        <Text style={styles.headline}>Welcome back</Text>
        <Text style={styles.subhead}>Sign in to continue the celebration</Text>

        {/* Segmented control */}
        <View style={styles.segment}>
          <Pressable
            testID="tab-mobile"
            style={[styles.segItem, mode === "mobile" && styles.segActive]}
            onPress={() => setMode("mobile")}
          >
            <Text style={[styles.segText, mode === "mobile" && styles.segTextActive]}>Mobile</Text>
          </Pressable>
          <Pressable
            testID="tab-email"
            style={[styles.segItem, mode === "email" && styles.segActive]}
            onPress={() => setMode("email")}
          >
            <Text style={[styles.segText, mode === "email" && styles.segTextActive]}>Email</Text>
          </Pressable>
        </View>

        {mode === "mobile" ? (
          !otpStep ? (
            <>
              <Text style={styles.label}>Mobile number</Text>
              <View style={styles.mobileRow}>
                <View style={styles.prefix}>
                  <Text style={styles.prefixText}>+91</Text>
                  <CaretDown size={14} color={ICON} weight="bold" />
                </View>
                <TextInput
                  testID="input-mobile"
                  value={mobile}
                  onChangeText={setMobile}
                  placeholder="e.g. 98765 43210"
                  placeholderTextColor={PLACEHOLDER}
                  style={[styles.input, styles.mobileInput]}
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>
              <View style={{ marginTop: 20 }}>
                <AppButton testID="send-otp" label="Send OTP" onPress={sendOtp} loading={busy} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>Enter OTP sent to +91 {mobile}</Text>
              <TextInput
                testID="input-otp"
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit code"
                placeholderTextColor={PLACEHOLDER}
                style={[styles.input, styles.otpInput]}
                keyboardType="number-pad"
                maxLength={6}
              />
              <View style={{ marginTop: 20 }}>
                <AppButton testID="verify-otp" label="Verify & continue" onPress={verify} loading={busy} />
              </View>
              <Pressable
                testID="resend-otp"
                style={styles.resendRow}
                onPress={() => {
                  setOtpStep(false);
                  setOtp("");
                }}
              >
                <Text style={styles.resendText}>Change number or resend</Text>
              </Pressable>
            </>
          )
        ) : (
          <>
            <Text style={styles.label}>Email address</Text>
            <View style={styles.inputWrap}>
              <EnvelopeSimple size={18} color={ICON} weight="bold" />
              <TextInput
                testID="input-email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={PLACEHOLDER}
                style={styles.inputFlex}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>
            <Text style={[styles.label, { marginTop: 16 }]}>Password</Text>
            <View style={styles.inputWrap}>
              <Lock size={18} color={ICON} weight="bold" />
              <TextInput
                testID="input-password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={PLACEHOLDER}
                style={styles.inputFlex}
                secureTextEntry
              />
            </View>
            <View style={{ marginTop: 20 }}>
              <AppButton testID="email-login" label="Log in" onPress={emailLogin} loading={busy} />
            </View>
          </>
        )}

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.orText}>or continue with</Text>
          <View style={styles.line} />
        </View>

        <AppButton
          testID="google-button"
          label="Continue with Google"
          variant="outline"
          onPress={google}
          loading={googleBusy}
          icon={<GoogleLogo size={18} color="#171334" weight="bold" />}
        />

        <View style={styles.spacer} />
        <Text style={styles.footerText}>
          New to EventVexa?{" "}
          <Text testID="go-signup" style={styles.footerLink} onPress={() => router.push("/signup")}>
            Create account
          </Text>
        </Text>
      </KeyboardAwareScrollView>
    </AuthBackground>
  );
}

const useStyles = makeStyles((t) => ({
  logoRow: { flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 26 },
  logoWord: { fontFamily: fonts.headingBold, fontSize: 26, letterSpacing: 0.3, color: "#FFFFFF" },
  headline: { fontFamily: fonts.serifBold, fontSize: 40, lineHeight: 46, color: "#FFFFFF", textAlign: "center" },
  subhead: { fontFamily: fonts.bodyMedium, fontSize: 15, color: "rgba(255,255,255,0.72)", textAlign: "center", marginTop: 6, marginBottom: 28 },
  segment: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.10)", borderRadius: t.radius.pill, padding: 4, marginBottom: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  segItem: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: t.radius.pill },
  segActive: { backgroundColor: t.colors.brandPrimary },
  segText: { fontFamily: fonts.bodyBold, fontSize: 15, color: "rgba(255,255,255,0.7)" },
  segTextActive: { color: "#FFFFFF" },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: "rgba(255,255,255,0.85)", marginBottom: 8 },
  mobileRow: { flexDirection: "row", gap: 10 },
  prefix: { flexDirection: "row", alignItems: "center", gap: 6, height: 54, paddingHorizontal: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, backgroundColor: "rgba(255,255,255,0.10)" },
  prefixText: { fontFamily: fonts.bodyBold, fontSize: 15, color: "#FFFFFF" },
  input: { height: 54, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15, color: "#FFFFFF", backgroundColor: "rgba(255,255,255,0.10)" },
  mobileInput: { flex: 1 },
  otpInput: { letterSpacing: 6, fontFamily: fonts.bodyBold, fontSize: 18 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, height: 54, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", borderRadius: t.radius.md, paddingHorizontal: 14, backgroundColor: "rgba(255,255,255,0.10)" },
  inputFlex: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: "#FFFFFF" },
  resendRow: { alignItems: "center", marginTop: 16 },
  resendText: { fontFamily: fonts.bodyBold, fontSize: 14, color: t.colors.accent },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 22, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.2)" },
  orText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: "rgba(255,255,255,0.6)" },
  spacer: { flex: 1, minHeight: 24 },
  footerText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: "rgba(255,255,255,0.7)", textAlign: "center", marginTop: 12 },
  footerLink: { fontFamily: fonts.bodyBold, color: t.colors.accent },
}));
