import { useEffect, useRef } from "react";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

const CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;

/**
 * Native Google Sign-In that yields a Google ID token for our backend to
 * verify (POST /auth/google { id_token }). Works on a dev/production build;
 * in Expo Go / web it opens the Google consent in a browser.
 */
export function useGoogleSignIn(onIdToken: (idToken: string) => void) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: CLIENT_ID,
    androidClientId: CLIENT_ID,
    iosClientId: CLIENT_ID,
    webClientId: CLIENT_ID,
  });
  const cb = useRef(onIdToken);
  cb.current = onIdToken;

  useEffect(() => {
    if (response?.type === "success") {
      const idToken =
        (response.params && response.params.id_token) ||
        (response.authentication && (response.authentication as any).idToken);
      if (idToken) cb.current(idToken);
    }
  }, [response]);

  return { promptAsync, ready: !!request };
}
