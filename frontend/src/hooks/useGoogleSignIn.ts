import { useCallback, useRef } from "react";
import { Platform } from "react-native";
import { GoogleSignin } from "@react-native-google-signin/google-signin";

// Web client ID is what we want as the ID token audience — eventvexa.com's
// /auth/google already trusts it, so no backend change is needed.
const WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

const isNative = Platform.OS === "ios" || Platform.OS === "android";

let configured = false;
function ensureConfigured() {
  if (configured) return;
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    ...(IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}),
    offlineAccess: false,
  });
  configured = true;
}

/**
 * Native Google Sign-In (Android/iOS). Returns a Google ID token whose audience
 * is the WEB client ID (via webClientId), which our backend verifies at
 * POST /auth/google { id_token }. Only works in a real build — not Expo Go / web.
 */
export function useGoogleSignIn(onIdToken: (idToken: string) => void) {
  const cb = useRef(onIdToken);
  cb.current = onIdToken;

  const promptAsync = useCallback(async () => {
    if (!isNative) {
      throw new Error("Google sign-in only works in the installed EventVexa app.");
    }
    ensureConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sign out first so the account chooser always appears.
    try {
      await GoogleSignin.signOut();
    } catch {}
    const result: any = await GoogleSignin.signIn();
    const idToken: string | undefined =
      result?.data?.idToken ?? result?.idToken ?? result?.data?.user?.idToken;
    if (idToken) {
      cb.current(idToken);
    } else {
      throw new Error("Google did not return an ID token.");
    }
  }, []);

  return { promptAsync, ready: isNative };
}
