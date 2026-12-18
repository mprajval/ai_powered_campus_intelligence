import { ApiReadyService } from "./api";
import type { Role } from "../types/auth";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenPayload {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: Exclude<Role, "ADMIN">;
}

export interface BackendUserPayload {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  is_demo: boolean;
  roles: Role[];
  created_at: string;
}

export class AuthApiService extends ApiReadyService {
  register(payload: RegisterPayload) {
    return this.request<BackendUserPayload>("/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  login(payload: LoginPayload) {
    return this.request<TokenPayload>("/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  refresh(refreshToken?: string) {
    return this.request<TokenPayload>("/v1/auth/refresh", {
      method: "POST",
      ...(refreshToken
        ? { body: JSON.stringify({ refresh_token: refreshToken }) }
        : {}),
    });
  }

  logout(refreshToken?: string) {
    return this.request<void>("/v1/auth/logout", {
      method: "POST",
      ...(refreshToken
        ? { body: JSON.stringify({ refresh_token: refreshToken }) }
        : {}),
    });
  }

  me() {
    return this.request<BackendUserPayload>("/v1/auth/me");
  }
}
