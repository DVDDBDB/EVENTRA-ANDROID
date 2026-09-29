import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_VEXA_API || process.env.EXPO_PUBLIC_BACKEND_URL;
export const TOKEN_KEY = "tickerai_session_token";

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken() {
  return inMemoryToken;
}

export async function loadStoredToken(): Promise<string | null> {
  const t = await storage.secureGet<string | null>(TOKEN_KEY, null);
  inMemoryToken = t;
  return t;
}

export async function persistToken(token: string) {
  inMemoryToken = token;
  await storage.secureSet(TOKEN_KEY, token);
}

export async function clearToken() {
  inMemoryToken = null;
  await storage.secureRemove(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (inMemoryToken) headers.Authorization = `Bearer ${inMemoryToken}`;

  const res = await fetch(`${BASE}/api${path}`, { ...options, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const message =
      (data && data.detail) || (typeof data === "string" ? data : "Something went wrong");
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path),
  post: <T,>(path: string, body?: any) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  put: <T,>(path: string, body?: any) =>
    request<T>(path, { method: "PUT", body: body ? JSON.stringify(body) : undefined }),
};

// Multipart upload — branches body shape by platform (web needs a Blob).
export async function uploadFile<T>(
  path: string,
  file: { uri: string; name: string; type: string },
  isWeb: boolean
): Promise<T> {
  const form = new FormData();
  if (isWeb) {
    const blob = await (await fetch(file.uri)).blob();
    form.append("file", blob, file.name);
  } else {
    form.append("file", { uri: file.uri, name: file.name, type: file.type } as any);
  }
  const headers: Record<string, string> = {};
  if (inMemoryToken) headers.Authorization = `Bearer ${inMemoryToken}`;
  const res = await fetch(`${BASE}/api${path}`, { method: "POST", headers, body: form as any });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new ApiError(res.status, (data && data.detail) || "Upload failed");
  }
  return data as T;
}

// Resolve a stored `picture` value to a loadable URL.
// Google avatars are full https URLs; our uploads are storage paths served via /api/files.
export function resolveImageUrl(picture?: string | null): string | null {
  if (!picture) return null;
  if (picture.startsWith("http")) return picture;
  const tok = inMemoryToken ? `?token=${encodeURIComponent(inMemoryToken)}` : "";
  return `${BASE}/api/files/${picture}${tok}`;
}
