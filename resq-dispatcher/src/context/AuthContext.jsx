import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = signed out
  const [profile, setProfile] = useState(null);
  const [authError, setAuthError] = useState("");

  async function loadProfile(userId) {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (error) {
      setProfile(null);
      return null;
    }
    setProfile(data);
    return data;
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) loadProfile(sessionUser.id);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadProfile(session.user.id);
      else setProfile(null);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function login(email, password) {
    setAuthError("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    const p = await loadProfile(data.user.id);
    if (!p || (p.role !== "dispatcher" && p.role !== "admin")) {
      await supabase.auth.signOut();
      const msg = "This account isn't set up for dispatcher access. Ask an admin to grant the dispatcher role.";
      setAuthError(msg);
      throw new Error(msg);
    }
    return data;
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  return (
    <AuthCtx.Provider value={{ user, profile, login, logout, authError, refreshProfile: () => user && loadProfile(user.id) }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}
