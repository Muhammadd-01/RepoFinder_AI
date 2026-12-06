import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isSupabaseConfigured, supabase } from "../../lib/supabaseClient";
import { AuthContext } from "./authContext";

const NOT_CONFIGURED = new Error("Sign-in isn't available: Supabase is not configured.");

/** Holds the Supabase session. Data requests go through /api with this session's token. */
export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") {
        setRecovering(false);
        // Drop every cached response so the next user never sees this user's data.
        queryClient.clear();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw NOT_CONFIGURED;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email, password, fullName) => {
    if (!supabase) throw NOT_CONFIGURED;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: fullName ? { full_name: fullName } : undefined,
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) throw error;
    // With email confirmation on, there is no session until the link is clicked.
    return { needsConfirmation: !data.session };
  }, []);

  // GitHub sign-in through Supabase OAuth. Off unless VITE_GITHUB_OAUTH=true,
  // because the GitHub provider must first be enabled in the Supabase dashboard.
  const signInWithGitHub = useCallback(async (next = "/dashboard") => {
    if (!supabase) throw NOT_CONFIGURED;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: `${window.location.origin}${next}` },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) throw NOT_CONFIGURED;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    if (!supabase) throw NOT_CONFIGURED;
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecovering(false);
  }, []);

  const value = useMemo(
    () => ({
      configured: isSupabaseConfigured,
      session,
      user: session?.user ?? null,
      loading,
      recovering,
      signIn,
      signUp,
      signInWithGitHub,
      githubEnabled: import.meta.env.VITE_GITHUB_OAUTH === "true",
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [session, loading, recovering, signIn, signUp, signInWithGitHub, signOut, requestPasswordReset, updatePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
