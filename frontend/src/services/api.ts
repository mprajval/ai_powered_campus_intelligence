export interface ApiConfig {
  baseUrl: string;
}

export const apiConfig: ApiConfig = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api").replace(/\/$/, ""),
};

const ACCESS_TOKEN_KEY = "campusiq.access-token";
const REFRESH_TOKEN_KEY = "campusiq.refresh-token";
const LOCAL_LOGOUT_KEY = "campusiq.logged-out";
const USER_DATA_STORAGE_KEYS = [
  "campusiq.demo-user.v1",
  "campusiq-career-assessment-v1",
  "campusiq-engineer-evolution-stage",
  "campusiq.attendance.preferences.v1",
];

let accessToken: string | null = null;
let legacyRefreshToken: string | null = null;
let legacyTokensLoaded = false;

function loadLegacyTokens() {
  if (legacyTokensLoaded) return;
  accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  legacyRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  legacyTokensLoaded = true;
}

export function getAccessToken() {
  loadLegacyTokens();
  return accessToken;
}

export function setAccessToken(token: string) {
  loadLegacyTokens();
  accessToken = token;
}

export function takeLegacyRefreshToken() {
  loadLegacyTokens();
  const token = legacyRefreshToken;
  legacyRefreshToken = null;
  return token;
}

export function clearTokens() {
  accessToken = null;
  legacyRefreshToken = null;
  legacyTokensLoaded = true;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  for (const key of USER_DATA_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

export function hasLocalLogout() {
  return localStorage.getItem(LOCAL_LOGOUT_KEY) === "true";
}

export function markLocalLogout() {
  localStorage.setItem(LOCAL_LOGOUT_KEY, "true");
}

export function clearLocalLogout() {
  localStorage.removeItem(LOCAL_LOGOUT_KEY);
}

export class ApiReadyService {
  constructor(protected readonly baseUrl = apiConfig.baseUrl) {}

  protected async request<T>(
    path: string,
    init?: RequestInit,
  ): Promise<T> {
    const accessToken = getAccessToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...init?.headers,
      },
    });

    if (response.status === 401) {
      const allowsRefresh = !["/v1/auth/login", "/v1/auth/register"].includes(path);
      if (allowsRefresh) {
        try {
          const legacyRefreshToken = takeLegacyRefreshToken();
          const refreshResponse = await fetch(`${this.baseUrl}/v1/auth/refresh`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            ...(legacyRefreshToken
              ? { body: JSON.stringify({ refresh_token: legacyRefreshToken }) }
              : {}),
          });
          if (refreshResponse.ok) {
            const tokens = await refreshResponse.json() as {
              access_token: string;
              refresh_token: string;
            };
            setAccessToken(tokens.access_token);
            return this.request<T>(path, init);
          }
        } catch {
          // Clear the session below.
        }
      }
      clearTokens();
      window.dispatchEvent(new CustomEvent("campusiq:unauthorized"));
    }

    if (!response.ok) {
      let detail = `API request failed with status ${response.status}`;
      try {
        const body = await response.json() as { detail?: string };
        if (body.detail) detail = body.detail;
      } catch {
        // Keep the status-based fallback.
      }
      throw new Error(detail);
    }

    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }

  protected async requestMultipart<T>(path: string, form: FormData): Promise<T> {
    const accessToken = getAccessToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      credentials: "include",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      body: form,
    });
    if (response.status === 401) {
      clearTokens();
      window.dispatchEvent(new CustomEvent("campusiq:unauthorized"));
    }
    if (!response.ok) {
      throw new Error(`Document upload failed (${response.status})`);
    }
    return response.json() as Promise<T>;
  }
}
