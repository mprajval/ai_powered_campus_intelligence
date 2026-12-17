export interface ApiConfig {
  baseUrl: string;
}

export const apiConfig: ApiConfig = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, ""),
};

const ACCESS_TOKEN_KEY = "campusiq.access-token";
const REFRESH_TOKEN_KEY = "campusiq.refresh-token";

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem("campusiq.demo-user.v1");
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
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...init?.headers,
      },
    });

    if (response.status === 401) {
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        try {
          const refreshResponse = await fetch(`${this.baseUrl}/v1/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
          if (refreshResponse.ok) {
            const tokens = await refreshResponse.json() as {
              access_token: string;
              refresh_token: string;
            };
            setTokens(tokens.access_token, tokens.refresh_token);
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
