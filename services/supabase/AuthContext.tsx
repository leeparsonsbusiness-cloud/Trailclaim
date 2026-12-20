import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import type { User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./client";
import { listPendingHikes } from "../offline/offlineDb";
import { syncAllPendingHikes } from "../offline/trailPacks";

interface AuthState {
  configured: boolean;
  user: User | null;
  loading: boolean;
  pendingHikes: number;
  syncing: boolean;
  lastSyncNote: string;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  refreshQueue: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

async function ensureProfileRow(user: User, displayName?: string) {
  if (!supabase) return;
  const fallbackName =
    displayName?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : user.email?.split("@")[0] ?? "Trailclaim Hiker");
  const handle = fallbackName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 18);
  await supabase.from("profiles").upsert(
    {
      id: user.id,
      display_name: fallbackName,
      handle: handle ? `${handle}_${user.id.slice(0, 4)}` : null,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [pendingHikes, setPendingHikes] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncNote, setLastSyncNote] = useState("");

  const refreshQueue = useCallback(async () => {
    try {
      const pending = await listPendingHikes();
      setPendingHikes(pending.length);
    } catch {
      // ignore on SSR
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!supabase) return;
    setSyncing(true);
    try {
      const res = await syncAllPendingHikes();
      setPendingHikes(res.remainingCount);
      if (res.syncedCount > 0) {
        setLastSyncNote(
          `Synced ${res.syncedCount} ${res.syncedCount === 1 ? "hike" : "hikes"} (${res.verifiedCount} GPS verified).`,
        );
      } else if (res.remainingCount > 0) {
        setLastSyncNote(
          `${res.remainingCount} queued offline — sign in online to verify.`,
        );
      } else {
        setLastSyncNote("All hikes synced.");
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void refreshQueue();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const u = data.session?.user ?? null;
        setUser(u);
        setLoading(false);
        if (u) {
          void ensureProfileRow(u).then(() => syncNow());
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const u = session?.user ?? null;
        setUser(u);
        if (u) {
          void ensureProfileRow(u).then(() => syncNow());
        }
      },
    );

    const appSub = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void refreshQueue();
        void supabase?.auth.getSession().then(({ data }) => {
          if (data.session?.user) void syncNow();
        });
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      appSub.remove();
    };
  }, [refreshQueue, syncNow]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: "Supabase is not configured." };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? { error: error.message } : {};
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string) => {
      if (!supabase) return { error: "Supabase is not configured." };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName?.trim() || "Trailclaim Hiker" },
        },
      });
      if (error) return { error: error.message };
      if (data.user && data.session) {
        await ensureProfileRow(data.user, displayName);
        return {};
      }
      return { needsConfirmation: true };
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setLastSyncNote("");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        user,
        loading,
        pendingHikes,
        syncing,
        lastSyncNote,
        signIn,
        signUp,
        signOut,
        refreshQueue,
        syncNow,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("Missing AuthProvider");
  return ctx;
}
