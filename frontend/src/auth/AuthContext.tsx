import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { CampusUser, Role } from "../types/auth";
import { AuthApiService, type BackendUserPayload } from "../services/authApi";
import {
  clearLocalLogout,
  clearTokens,
  hasLocalLogout,
  markLocalLogout,
  setAccessToken,
  takeLegacyRefreshToken,
} from "../services/api";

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
  const navigate = useNavigate();

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("campusiq:unauthorized", handleUnauthorized);

    if (hasLocalLogout()) {
      clearTokens();
      setIsRestoring(false);
      return () => window.removeEventListener("campusiq:unauthorized", handleUnauthorized);
    }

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

    return () => window.removeEventListener("campusiq:unauthorized", handleUnauthorized);
  }, [authApi]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isAuthenticated: user !== null,
    isRestoring,
    login: async (email, password) => {
      const tokens = await authApi.login({ email, password });
      clearLocalLogout();
      setAccessToken(tokens.access_token);
      const payload = await authApi.me();
      setUser(toCampusUser(payload));
    },
    register: async (name, email, password, role) => {
      await authApi.register({ name, email, password, role });
      const tokens = await authApi.login({ email, password });
      clearLocalLogout();
      setAccessToken(tokens.access_token);
      const payload = await authApi.me();
      setUser(toCampusUser(payload));
    },
    logout: async () => {
      let logoutWarning: string | undefined;
      try {
        await authApi.logout(takeLegacyRefreshToken() ?? undefined);
      } catch {
        logoutWarning =
          "You were signed out on this device, but the server could not confirm session revocation.";
      } finally {
        clearTokens();
        markLocalLogout();
        setUser(null);
        navigate("/login", {
          replace: true,
          state: logoutWarning ? { logoutWarning } : null,
        });
      }
    },
  }), [authApi, isRestoring, navigate, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
