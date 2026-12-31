import { Capacitor } from "@capacitor/core";

export const CUSTOM_API_URL_KEY = "smart-lotus-api-base-url";
export const DEEP_LINK_SCHEME = "vn.smartlotus.app";
export const DEFAULT_DEEP_LINK_REDIRECT = `${DEEP_LINK_SCHEME}://auth-callback`;

type NetworkErrorListener = (info: { url: string; message: string }) => void;
const networkErrorListeners = new Set<NetworkErrorListener>();

export function subscribeApiNetworkError(listener: NetworkErrorListener): () => void {
  networkErrorListeners.add(listener);
  return () => {
    networkErrorListeners.delete(listener);
  };
}

export function emitApiNetworkError(url: string, message: string): void {
  for (const listener of networkErrorListeners) {
    listener({ url, message });
  }
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function normalizeBaseUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.includes("<") || trimmed.includes(">")) return "";
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function getCustomApiBaseUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeBaseUrl(window.localStorage.getItem(CUSTOM_API_URL_KEY));
  } catch {
    return "";
  }
}

export function setCustomApiBaseUrl(url: string): string {
  const normalized = normalizeBaseUrl(url);
  if (typeof window !== "undefined") {
    if (normalized) {
      window.localStorage.setItem(CUSTOM_API_URL_KEY, normalized);
    } else {
      window.localStorage.removeItem(CUSTOM_API_URL_KEY);
    }
  }
  return normalized;
}

export function getApiBaseUrl(): string {
  const override = getCustomApiBaseUrl();
  if (override) return override;
  return normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);
}

export function apiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function isValidHttpUrl(urlString: string | undefined | null): boolean {
  if (!urlString) return false;
  if (urlString.includes("<") || urlString.includes(">")) return false;
  try {
    const parsed = new URL(urlString);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function getSupabaseConfig(): { url: string; key: string; isConfigured: boolean } {
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const fallbackProxy = getApiBaseUrl() || (typeof window !== "undefined" && !isNativePlatform() ? window.location.origin : "");

  const validEnvUrl = isValidHttpUrl(envUrl) ? envUrl!.replace(/\/+$/, "") : "";
  const url = validEnvUrl || (isValidHttpUrl(fallbackProxy) ? fallbackProxy : "https://placeholder.supabase.co");
  const key = envKey && !envKey.includes("<") && envKey !== "sb_publishable_replace_me"
    ? envKey
    : "placeholder-key";

  return {
    url,
    key,
    isConfigured: url !== "https://placeholder.supabase.co" && key !== "placeholder-key",
  };
}

export function getAuthRedirectUrl(): string {
  const configured = (import.meta.env.VITE_DEEP_LINK_REDIRECT_URL ?? "").trim();
  if (isNativePlatform()) {
    return configured || DEFAULT_DEEP_LINK_REDIRECT;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return configured || DEFAULT_DEEP_LINK_REDIRECT;
}

export function getQrBaseOrigin(): string {
  const base = getApiBaseUrl();
  if (base) return base;
  if (typeof window !== "undefined" && !isNativePlatform()) return window.location.origin;
  return "https://smartlotus.edu.vn";
}

