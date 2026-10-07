'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

/** The shape `/api/auth/me` returns — `publicUser()` in lib/server/auth.ts. */
export interface SessionUser {
  id: string;
  email: string;
  storeName: string;
  plan: string | null;
  subscriptionStatus: string;
}

interface AuthValue {
  user: SessionUser | null;
  /**
   * True until the first probe settles. Before it flips, `user: null` means
   * "not known yet", not "signed out" — a distinction only the one place that
   * needs to avoid a layout shift has to care about.
   */
  loading: boolean;
  /**
   * Adopt a user the caller already holds — login and signup both return one,
   * and signing out passes `null`. Retires any probe still in flight.
   */
  setUser: (user: SessionUser | null) => void;
  /** Ask the server again. */
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * Who is signed in, for the parts of the site that are not server components.
 *
 * The session is an httpOnly cookie (`revsentry_session`, 30 days), so nothing
 * in the browser can read it — `document.cookie` will never show it. That
 * leaves one honest source of truth, `GET /api/auth/me`, and this provider is
 * where it is asked. Once, at the root, rather than separately in each of the
 * three places that render the nav.
 *
 * The probe answers 200 either way: `{ user: null }` for an anonymous visitor
 * and `{ user, stores }` for a signed-in one. So the check is the body, never
 * `res.ok` — which is why this cannot copy the 401-means-signed-out pattern
 * that /account and /alerts use.
 *
 * Deliberately not resolved on the server. Reading the cookie in the root
 * layout would let the nav render correctly on the first paint, and it would
 * also opt every route in the app into dynamic rendering — including the
 * marketing pages that are the whole reason the site is fast. The cost of
 * staying client-side is that a signed-in visitor sees the link read LOGIN for
 * the first moment of a fresh load before it swaps. Anonymous visitors, who are
 * most of them, see nothing change at all.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const live = useRef(true);
  /**
   * Which answer is the newest one asked for. Every probe stamps itself on the
   * way out and only writes back if it is still the newest on the way in.
   *
   * Without this the provider has a race it loses badly: the probe is slow (it
   * cannot start until the bundle hydrates, and the round trip follows), so on
   * a page a visitor lands on and acts quickly — /account, where SIGN OUT is
   * right there — the mount probe is still in flight when they sign out.
   * `setUser(null)` clears the nav, and then the stale probe lands a moment
   * later carrying the session it read *before* the logout and puts the user
   * straight back, leaving DASHBOARD in the nav of someone who just signed out.
   */
  const gen = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++gen.current;
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!live.current || gen.current !== mine) return;
      setUserState(data?.user ?? null);
    } catch {
      // A probe that never landed is not the same fact as a visitor with no
      // session, and writing `null` here would sign a signed-in visitor out of
      // the interface over one dropped request. Leave whatever we last knew.
      if (!live.current || gen.current !== mine) return;
    } finally {
      if (live.current && gen.current === mine) setLoading(false);
    }
  }, []);

  /**
   * Adopt an answer the caller already holds — login and signup both return the
   * user, and signing out is an answer of `null`. It is newer than anything in
   * flight by definition, so it retires the probes instead of racing them.
   */
  const setUser = useCallback((next: SessionUser | null) => {
    gen.current += 1;
    setUserState(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    live.current = true;
    void refresh();
    return () => {
      live.current = false;
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ user, loading, setUser, refresh }),
    [user, loading, setUser, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Falls back to a signed-out value rather than throwing when there is no
 * provider above. A missing provider is a mistake worth catching, but the blast
 * radius is wrong: this is read by the navigation, and throwing would take the
 * whole page down to leave one link reading "LOGIN".
 */
const SIGNED_OUT: AuthValue = {
  user: null,
  loading: false,
  setUser: () => {},
  refresh: async () => {},
};

export function useAuth(): AuthValue {
  return useContext(AuthContext) ?? SIGNED_OUT;
}
