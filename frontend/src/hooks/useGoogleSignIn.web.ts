import { useCallback, useRef } from "react";

// Web has no native Google module; the button just reports it needs the app.
export function useGoogleSignIn(onIdToken: (idToken: string) => void) {
  const cb = useRef(onIdToken);
  cb.current = onIdToken;
  const promptAsync = useCallback(async () => {
    throw new Error("Google sign-in only works in the installed EventVexa app.");
  }, []);
  return { promptAsync, ready: false };
}
