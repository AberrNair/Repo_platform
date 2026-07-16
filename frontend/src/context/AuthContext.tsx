import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { api, setToken, type User } from "../lib/api";

const REFRESH_KEY = "fsv_refresh_token";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const refresh = localStorage.getItem(REFRESH_KEY);
    if (!refresh) { setLoading(false); return; }

    api.refresh(refresh)
      .then((r) => {
        setToken(r.accessToken);
        localStorage.setItem(REFRESH_KEY, r.refreshToken);
        setUser(r.user);
      })
      .catch(() => {
        setToken(null);
        localStorage.removeItem(REFRESH_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const r = await api.login(email, password);
    setToken(r.accessToken);
    localStorage.setItem(REFRESH_KEY, r.refreshToken);
    setUser(r.user);
  };

  const logout = () => {
    const refresh = localStorage.getItem(REFRESH_KEY);
    if (refresh) api.logout(refresh).catch(() => {});
    setToken(null);
    localStorage.removeItem(REFRESH_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}