import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export interface AuthUser {
  email: string;
  role: string;
}

export interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const TOKEN_KEY = 'apex_admin_token';

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveStoredToken(value: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, value);
  } catch {
    // Trình duyệt chặn localStorage: phiên chỉ giữ trong bộ nhớ.
  }
}

function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Bỏ qua lỗi xoá token.
  }
}

function extractError(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const raw = (data as { error?: unknown }).error;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw : null;
}

function extractToken(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const raw = (data as { token?: unknown }).token;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function extractUser(data: unknown): AuthUser | null {
  if (!data || typeof data !== 'object') return null;
  const raw = (data as { user?: unknown }).user;
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { email?: unknown; role?: unknown };
  const email = typeof candidate.email === 'string' ? candidate.email : '';
  if (email.length === 0) return null;
  return { email, role: typeof candidate.role === 'string' ? candidate.role : 'admin' };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => readStoredToken() !== null);

  const logout = useCallback((): void => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const activeToken = readStoredToken();
    if (!activeToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const verifySession = async (): Promise<void> => {
      try {
        const res = await fetch('/api/auth', {
          headers: { Authorization: `Bearer ${activeToken}` },
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Phiên đăng nhập đã hết hạn.');
        const data: unknown = await res.json();
        const verified = extractUser(data);
        if (!verified) throw new Error('Phản hồi xác thực không hợp lệ.');
        if (cancelled) return;
        setToken(activeToken);
        setUser(verified);
      } catch {
        if (cancelled) return;
        logout();
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void verifySession();

    return () => {
      cancelled = true;
    };
  }, [logout]);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data: unknown = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(extractError(data) || `Đăng nhập thất bại (HTTP ${res.status}).`);
    }

    const nextToken = extractToken(data);
    const nextUser = extractUser(data);
    if (!nextToken || !nextUser) {
      throw new Error('Phản hồi đăng nhập không hợp lệ.');
    }

    saveStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const value: AuthContextValue = { token, user, loading, login, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider.');
  return ctx;
}

export const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-[#0B0D12] px-4 text-sm text-slate-300'>
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!user) {
    return <Navigate to='/login' state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
