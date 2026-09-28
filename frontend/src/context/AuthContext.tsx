import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import {
  api,
  uploadFile,
  persistToken,
  clearToken,
  loadStoredToken,
  setAuthToken,
  ApiError,
} from "@/src/api/client";

WebBrowser.maybeCompleteAuthSession();

export type AppUser = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
  mobile?: string | null;
  city?: string | null;
  role?: "customer" | "organizer" | "admin" | string | null;
  wallet_balance?: number;
  interests: string[];
  auth_provider: string;
};

type AuthContextType = {
  user: AppUser | null;
  loading: boolean;
  loginEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (email: string, password: string, name: string) => Promise<void>;
  requestOtp: (mobile: string) => Promise<{ dev_mode: boolean; dev_otp?: string }>;
  verifyOtp: (mobile: string, otp: string, name?: string, email?: string) => Promise<void>;
  loginGoogle: () => Promise<void>;
  loginGoogleIdToken: (idToken: string, role?: string | null) => Promise<void>;
  logout: () => Promise<void>;
  updateInterests: (interests: string[]) => Promise<void>;
  updateProfile: (fields: { name?: string; city?: string }) => Promise<void>;
  uploadAvatar: (file: { uri: string; name: string; type: string }) => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);
export const useAuth = () => useContext(AuthContext);

const processedSessionIds = new Set<string>();

function extractSessionId(url: string | null): string | null {
  if (!url) return null;
  const m = url.match(/[?#&]session_id=([^&#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// Map an EventVexa API user object to our AppUser shape.
function mapUser(raw: any): AppUser {
  const u = raw && raw.user ? raw.user : raw;
  return {
    user_id: u.id ?? u.user_id ?? "",
    email: u.email ?? "",
    name: u.name ?? u.full_name ?? "",
    picture: u.avatar ?? u.photo ?? u.picture ?? null,
    mobile: u.mobile ?? u.phone ?? null,
    city: u.city ?? null,
    role: u.role ?? "customer",
    wallet_balance: u.wallet_balance ?? u.wallet ?? undefined,
    interests: u.interests ?? [],
    auth_provider: u.auth_provider ?? "email",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const exchangeSessionId = useCallback(async (sessionId: string) => {
    if (processedSessionIds.has(sessionId)) return;
    processedSessionIds.add(sessionId);
    const res = await api.post<{ session_token: string; user: AppUser }>("/auth/session", {
      session_id: sessionId,
    });
    await persistToken(res.session_token);
    setUser(res.user);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const token = await loadStoredToken();
      if (token) {
        try {
          const res = await api.get<any>("/auth/me");
          setUser(mapUser(res));
        } catch {
          await clearToken();
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();

    // Cold start deep link (mobile)
    Linking.getInitialURL().then((url) => {
      const sid = extractSessionId(url);
      if (sid) exchangeSessionId(sid).catch(() => {});
    });

    const sub = Linking.addEventListener("url", ({ url }) => {
      const sid = extractSessionId(url);
      if (sid) exchangeSessionId(sid).catch(() => {});
    });
    return () => sub.remove();
  }, [bootstrap, exchangeSessionId]);

  const loginEmail = async (email: string, password: string) => {
    const res = await api.post<any>("/auth/login", { email, password });
    await persistToken(res.token);
    setUser(mapUser(res.user));
  };

  const registerEmail = async (email: string, password: string, name: string) => {
    // EventVexa: register then verify email OTP. If a token is returned, log in directly.
    const res = await api.post<any>("/auth/register", { email, password, name });
    if (res && res.token) {
      await persistToken(res.token);
      setUser(mapUser(res.user));
    }
  };

  const requestOtp = async (mobile: string) => {
    const res = await api.post<any>("/auth/mobile/request", { mobile });
    return { dev_mode: !!res?.dev_otp, dev_otp: res?.dev_otp };
  };

  const verifyOtp = async (mobile: string, otp: string, _name?: string, _email?: string) => {
    const res = await api.post<any>("/auth/mobile/verify", { mobile, otp });
    await persistToken(res.token);
    setUser(mapUser(res.user));
  };

  const loginGoogle = async () => {
    // Native Google ID-token sign-in is handled via the useGoogleSignIn hook,
    // which calls loginGoogleIdToken() with the token. Stub for legacy callers.
    throw new ApiError(0, "Use the Continue with Google button.");
  };

  const loginGoogleIdToken = async (idToken: string, role: string | null = null) => {
    const res = await api.post<any>("/auth/google", { id_token: idToken, role });
    await persistToken(res.token);
    setUser(mapUser(res.user));
  };

  const logout = async () => {
    await clearToken();
    setAuthToken(null);
    setUser(null);
  };

  const updateInterests = async (interests: string[]) => {
    const res = await api.post<{ user: AppUser }>("/auth/interests", { interests });
    setUser(res.user);
  };

  const updateProfile = async (fields: { name?: string; city?: string }) => {
    const res = await api.post<{ user: AppUser }>("/auth/profile", fields);
    setUser(res.user);
  };

  const uploadAvatar = async (file: { uri: string; name: string; type: string }) => {
    const res = await uploadFile<{ user: AppUser }>("/auth/avatar", file, Platform.OS === "web");
    setUser(res.user);
  };

  const refreshUser = async () => {
    try {
      const res = await api.get<any>("/auth/me");
      setUser(mapUser(res));
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginEmail,
        registerEmail,
        requestOtp,
        verifyOtp,
        loginGoogle,
        loginGoogleIdToken,
        logout,
        updateInterests,
        updateProfile,
        uploadAvatar,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
