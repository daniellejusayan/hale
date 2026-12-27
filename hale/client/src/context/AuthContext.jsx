import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { get, post, patch } from "../lib/api.js";
import { applyTheme } from "../lib/theme.js";
import { emitDataChanged } from "../lib/events.js";

const AuthContext = createContext(null);

/** Holds the logged-in user. The session itself is an httpOnly cookie. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  // Where to go after an intentional sign-out (so protected pages don't bounce to /login).
  const [exitTo, setExitTo] = useState(null);
  // For a new account waiting for its emailed code: { sentTo, resendAt (ms) }.
  const [verification, setVerificationState] = useState(null);
  const setVerification = useCallback((v) => setVerificationState(v ? { sentTo: v.sentTo, resendAt: Date.now() + (v.resendIn ?? 0) * 1000 } : null), []);

  useEffect(() => {
    get("/auth/me")
      .then((d) => {
        setUser(d.user);
        setVerification(d.verification);
      })
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, [setVerification]);

  // Keep the theme in sync with the account preference.
  useEffect(() => {
    if (user) applyTheme(user.preferences?.theme ?? "system");
  }, [user?.preferences?.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (email, password) => {
    const d = await post("/auth/login", { email, password });
    setExitTo(null);
    if (d.user.emailVerified === false) {
      // Logging in to a not-yet-verified account: fetch how long until a resend is allowed.
      const me = await get("/auth/me").catch(() => null);
      setVerification(me?.verification ?? { sentTo: d.user.email, resendIn: 0 });
    }
    setUser(d.user);
    return d.user;
  }, [setVerification]);

  const register = useCallback(async (name, email, password) => {
    const d = await post("/auth/register", { name, email, password });
    setExitTo(null);
    setVerification(d.verification);
    setUser(d.user);
    return d.user;
  }, [setVerification]);

  /** Enters the emailed code. */
  const verifyEmail = useCallback(async (code) => {
    const d = await post("/auth/verify", { code });
    setVerification(null);
    setUser(d.user);
    return d.user;
  }, [setVerification]);

  /** Sends a new code. */
  const resendCode = useCallback(async () => {
    const d = await post("/auth/resend-code");
    setVerification(d);
  }, [setVerification]);

  /** Wrong email typed: delete the unverified account and start again. */
  const cancelSignup = useCallback(async () => {
    await post("/auth/cancel-signup");
    setVerification(null);
    setExitTo("/register");
    setUser(null);
  }, [setVerification]);

  const startDemo = useCallback(async () => {
    const d = await post("/auth/demo");
    setExitTo(null);
    setUser(d.user);
    return d.user;
  }, []);

  /** Forget the user locally and go to `to` (used after logout or account deletion). */
  const signOut = useCallback((to = "/") => {
    setExitTo(to);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    await post("/auth/logout").catch(() => {});
    signOut("/");
  }, [signOut]);

  /** PATCH /users/me and keep the new user (targets are recalculated on the server). */
  const updateMe = useCallback(async (changes) => {
    const d = await patch("/users/me", changes);
    setUser(d.user);
    emitDataChanged();
    return d.user;
  }, []);

  const value = useMemo(
    () => ({ user, ready, exitTo, verification, setUser, login, register, verifyEmail, resendCode, cancelSignup, startDemo, logout, signOut, updateMe, units: user?.preferences?.units ?? "metric" }),
    [user, ready, exitTo, verification, login, register, verifyEmail, resendCode, cancelSignup, startDemo, logout, signOut, updateMe],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
