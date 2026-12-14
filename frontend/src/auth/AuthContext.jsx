import { createContext, useContext, useEffect, useState } from "react";

// DEMO session: the signed-in user is kept in browser storage so the navigation and
// route placeholders can react to it. This is not secure authentication.
const STORAGE_KEY = "ua_demo_session";
const AuthContext = createContext(null);

function readStoredUser() {
  const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); // false until browser storage has been read

  useEffect(() => {
    setUser(readStoredUser());
    setReady(true);
  }, []);

  // "Remember me" keeps the session after the browser closes (localStorage);
  // otherwise it lasts for this tab only (sessionStorage).
  const signIn = (signedInUser, remember, tokens = null) => {
    signOut();
    const session = { ...signedInUser, ...(tokens ? { tokens } : {}) };
    (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session));
    setUser(session);
  };

  function signOut() {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
