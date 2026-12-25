import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { AppRole, UserProfile, UserSubscription } from '@/types/database';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  roles: AppRole[];
  isVip: boolean;
  activeSubscription: UserSubscription | null;
  loading: boolean;
  isConfigured: boolean;
  hasRole: (role: AppRole) => boolean;
  isStaff: boolean;
  isOwner: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, username: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [activeSubscription, setActiveSubscription] = useState<UserSubscription | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserContext = async (uid: string) => {
    if (!supabase) return;
    const [profRes, rolesRes, subRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', uid),
      supabase
        .from('user_subscriptions')
        .select('*')
        .eq('user_id', uid)
        .eq('status', 'active')
        .gt('expires_at', new Date().toISOString())
        .order('expires_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (profRes.data) setProfile(profRes.data as UserProfile);
    if (rolesRes.data) setRoles(rolesRes.data.map((r) => r.role as AppRole));
    setActiveSubscription((subRes.data as UserSubscription | null) ?? null);
  };

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        loadUserContext(currentUser.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        loadUserContext(nextUser.id);
      } else {
        setProfile(null);
        setRoles([]);
        setActiveSubscription(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string, username: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username, display_name: username } },
    });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const resetPassword = async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    return { error: error?.message ?? null };
  };

  const hasRole = (role: AppRole) => roles.includes(role);
  const isOwner = hasRole('owner');
  const isStaff = isOwner || hasRole('reviewer') || hasRole('editor');
  const isVip = Boolean(activeSubscription && new Date(activeSubscription.expires_at) > new Date());

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        roles,
        isVip,
        activeSubscription,
        loading,
        isConfigured: isSupabaseConfigured,
        hasRole,
        isStaff,
        isOwner,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile: async () => {
          if (user) await loadUserContext(user.id);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
