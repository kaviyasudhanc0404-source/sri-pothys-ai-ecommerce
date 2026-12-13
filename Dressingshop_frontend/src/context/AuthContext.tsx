import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiRequest } from "@/services/api";
import { safeStorage } from "@/lib/storage";
import type { User } from "@/types";

type AuthResponse = { token: string; user: User };

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: { firstName: string; lastName: string; email: string; password: string; phone?: string }) => Promise<User>;
  updateUser: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const tokenExpiry = (token: string): number | null => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
};

const isExpired = (token: string) => {
  const expiry = tokenExpiry(token);
  return expiry !== null && Date.now() >= expiry;
};

/** Read synchronously so protected pages know the session on the very first render. */
const readSession = (): { token: string | null; user: User | null } => {
  const token = safeStorage.get("authToken");
  const rawUser = safeStorage.get("authUser");
  if (!token || !rawUser || isExpired(token)) return { token: null, user: null };
  try {
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    return { token: null, user: null };
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState(readSession);

  const persist = useCallback((token: string | null, user: User | null) => {
    if (token && user) {
      safeStorage.set("authToken", token);
      safeStorage.set("authUser", JSON.stringify(user));
    } else {
      safeStorage.remove("authToken");
      safeStorage.remove("authUser");
    }
    setSession({ token, user });
  }, []);

  const logout = useCallback(() => persist(null, null), [persist]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<AuthResponse>("/auth/login", { method: "POST", body: { email: email.trim(), password } });
      persist(data.token, data.user);
      return data.user;
    },
    [persist]
  );

  const register = useCallback<AuthContextType["register"]>(
    async (input) => {
      const data = await apiRequest<AuthResponse>("/auth/register", { method: "POST", body: input });
      persist(data.token, data.user);
      return data.user;
    },
    [persist]
  );

  const updateUser = useCallback(
    (user: User) => {
      setSession((current) => {
        if (current.token) safeStorage.set("authUser", JSON.stringify(user));
        return { ...current, user };
      });
    },
    []
  );

  // api.ts fires this when the server rejects the token.
  useEffect(() => {
    window.addEventListener("auth:logout", logout);
    return () => window.removeEventListener("auth:logout", logout);
  }, [logout]);

  // Log out exactly when the token expires.
  useEffect(() => {
    if (!session.token) return;
    const expiry = tokenExpiry(session.token);
    if (!expiry) return;
    const timer = window.setTimeout(logout, Math.max(0, expiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session.token, logout]);

  // Refresh the stored profile once per session (role or name may have changed).
  useEffect(() => {
    if (!session.token) return;
    apiRequest<{ user: User }>("/auth/profile", { token: session.token })
      .then((data) => data?.user && updateUser(data.user))
      .catch(() => undefined);
  }, [session.token, updateUser]);

  const value = useMemo<AuthContextType>(
    () => ({
      user: session.user,
      token: session.token,
      isAuthenticated: Boolean(session.token && session.user),
      isAdmin: session.user?.role === "admin",
      login,
      register,
      updateUser,
      logout,
    }),
    [session, login, register, updateUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};
