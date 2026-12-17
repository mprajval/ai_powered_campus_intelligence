import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CampusUser, Role } from "../types/auth";
import { AuthApiService, type BackendUserPayload } from "../services/authApi";
import { clearTokens, getRefreshToken, setTokens } from "../services/api";

interface AuthContextValue {
  user: CampusUser | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role: Exclude<Role, "ADMIN">) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toCampusUser(payload: BackendUserPayload): CampusUser {
  const role = payload.roles[0] as Role;
  return {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role,
    department: role === "STUDENT" ? "Student account" : role === "FACULTY" ? "Faculty account" : "Campus Operations",
    details: role,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CampusUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const authApi = useMemo(() => new AuthApiService(), []);

  useEffect(() => {
    const restore = async () => {
      try {
        const payload = await authApi.me();
        setUser(toCampusUser(payload));
      } catch {
        clearTokens();
        setUser(null);
      } finally {
        setIsRestoring(false);
      }
    };
    void restore();

    const handleUnauthorized = () => setUser(null);
    window.addEventListener("campusiq:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("campusiq:unauthorized", handleUnauthorized);
  }, [authApi]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isAuthenticated: user !== null,
    isRestoring,
    login: async (email, password) => {
      const tokens = await authApi.login({ email, password });
      setTokens(tokens.access_token, tokens.refresh_token);
      const payload = await authApi.me();
      setUser(toCampusUser(payload));
    },
    register: async (name, email, password, role) => {
      await authApi.register({ name, email, password, role });
      const tokens = await authApi.login({ email, password });
      setTokens(tokens.access_token, tokens.refresh_token);
      const payload = await authApi.me();
      setUser(toCampusUser(payload));
    },
    logout: async () => {
      try {
        const refreshToken = getRefreshToken();
        if (refreshToken) await authApi.logout(refreshToken);
      } finally {
        clearTokens();
        setUser(null);
      }
    },
  }), [authApi, isRestoring, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
