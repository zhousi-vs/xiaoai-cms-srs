import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ACCOUNTS, can, type Account, type Actor, type Perm, type Role } from "./domain/types";

const KEY = "xiaoai-session";
const HOURS = 8;

export interface Session extends Actor {
  role: Role;
  title: string;
  expiresAt: number;
}

interface AuthValue {
  session: Session | null;
  login: (name: string, password: string) => string | null;
  logout: () => void;
  allowed: (perm: Perm) => boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

function read(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    if (!session.expiresAt || session.expiresAt < Date.now()) {
      localStorage.removeItem(KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(read);
  const value = useMemo<AuthValue>(() => {
    return {
      session,
      login: (name, password) => {
        const account = ACCOUNTS.find((item) => item.name === name.trim() && item.password === password);
        if (!account) return "账号或密码不正确";
        const next: Session = {
          id: account.id,
          name: account.name,
          role: account.role,
          title: account.title,
          expiresAt: Date.now() + HOURS * 3600 * 1000,
        };
        localStorage.setItem(KEY, JSON.stringify(next));
        setSession(next);
        return null;
      },
      logout: () => {
        localStorage.removeItem(KEY);
        setSession(null);
      },
      allowed: (perm) => (session ? can(session.role, perm) : false),
    };
  }, [session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider 缺失");
  return ctx;
}

export function actorOf(session: Session): Actor {
  return { id: session.id, name: session.name, role: session.role };
}

export function accountByRole(role: Role): Account | undefined {
  return ACCOUNTS.find((item) => item.role === role);
}
