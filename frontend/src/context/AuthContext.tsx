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
} from "@/src/api/client";

WebBrowser.maybeCompleteAuthSession();

export type AppUser = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
  mobile?: string | null;
  city?: string | null;
  role?: "user" | "organizer" | string | null;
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
          const res = await api.get<{ user: AppUser }>("/auth/me");
          setUser(res.user);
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
    const res = await api.post<{ session_token: string; user: AppUser }>("/auth/login", {
      email,
      password,
    });
    await persistToken(res.session_token);
    setUser(res.user);
  };

  const registerEmail = async (email: string, password: string, name: string) => {
    const res = await api.post<{ session_token: string; user: AppUser }>("/auth/register", {
      email,
      password,
      name,
    });
    await persistToken(res.session_token);
    setUser(res.user);
  };

  const requestOtp = async (mobile: string) => {
    return api.post<{ dev_mode: boolean; dev_otp?: string }>("/auth/otp/request", { mobile });
  };

  const verifyOtp = async (mobile: string, otp: string, name?: string, email?: string) => {
    const res = await api.post<{ session_token: string; user: AppUser }>("/auth/otp/verify", {
      mobile,
      otp,
      name,
      email,
    });
    await persistToken(res.session_token);
    setUser(res.user);
  };

  const loginGoogle = async () => {
    const redirectUrl =
      Platform.OS === "web" ? window.location.origin + "/" : Linking.createURL("");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    let sid: string | null = null;
    if (result.type === "success" && result.url) {
      sid = extractSessionId(result.url);
    }
    if (!sid) {
      const initial = await Linking.getInitialURL();
      sid = extractSessionId(initial);
    }
    if (sid) await exchangeSessionId(sid);
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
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
      const res = await api.get<{ user: AppUser }>("/auth/me");
      setUser(res.user);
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
