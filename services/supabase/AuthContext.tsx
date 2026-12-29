import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./client";
import { pendingFor } from "../offline/trailPacks";
import { syncAllPendingHikes } from "../offline/trailPacks";
import {
  deleteMyAccountRemote,
  identifyRockWithAi,
  listOfflineRockQueue,
  removeOfflineRockScan,
  saveRockSpecimen,
  uploadImageToBucket,
} from "./dataService";
import { registerPushToken } from "../notifications/push";
import { setSoundscapeEnabled } from "../audio/soundscape";
import type { UserProfile } from "../../types/schema";

const PROFILE_CACHE_KEY = "trailclaim:cached_profile:v1";

interface AuthState {
  configured: boolean;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  pendingHikes: number;
  pendingRocks: number;
  syncing: boolean;
  lastSyncNote: string;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
    handle?: string,
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signInWithApple: () => Promise<{ error?: string }>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<{ error?: string }>;
  uploadAvatar: (localUri: string) => Promise<{ error?: string }>;
  deleteAccount: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshQueue: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function cleanHandle(raw: string, fallbackId: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]+/g, "")
    .slice(0, 20);
  return cleaned.length >= 2 ? cleaned : `hiker_${fallbackId.slice(0, 5)}`;
}

async function ensureAndLoadProfile(
  user: User,
  displayName?: string,
  preferredHandle?: string,
): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data: existing } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) {
    const prof = existing as UserProfile;
    setSoundscapeEnabled(prof.audio_enabled ?? true);
    void AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(prof));
    return prof;
  }

  const name =
    displayName?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : user.email?.split("@")[0] ?? "Trailclaim Hiker");

  const baseHandle = cleanHandle(preferredHandle || name, user.id);
  const candidate =
    preferredHandle && preferredHandle.trim().length >= 2
      ? baseHandle
      : `${baseHandle}_${user.id.slice(0, 4)}`;

  const { data: created, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        display_name: name,
        handle: candidate,
        home_biome: "high_sierra",
        auto_weather_biome: true,
        active_park_id: "angeles",
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (error && error.message.includes("handle")) {
    const { data: retry } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          display_name: name,
          handle: `${baseHandle}_${user.id.slice(0, 5)}`,
          home_biome: "high_sierra",
          auto_weather_biome: true,
          active_park_id: "angeles",
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();
    if (retry) {
      void AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(retry));
      return retry as UserProfile;
    }
  }

  if (created) {
    setSoundscapeEnabled((created as UserProfile).audio_enabled ?? true);
    void AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(created));
    return created as UserProfile;
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [pendingHikes, setPendingHikes] = useState(0);
  const [pendingRocks, setPendingRocks] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncNote, setLastSyncNote] = useState("");

  useEffect(() => {
    setPendingRocks(0);
    setPendingHikes(0);
    setLastSyncNote("");
  }, [user?.id]);
  const running = useRef(new Set<string>());
  const refreshQueue = useCallback(async () => {
    const uid = (await supabase?.auth.getSession())?.data.session?.user.id;
    if (!uid) {
      setPendingHikes(0);
      setPendingRocks(0);
      return;
    }
    try {
      const [hikes, rocks] = await Promise.all([
        pendingFor(uid),
        listOfflineRockQueue(uid),
      ]);
      setPendingHikes(hikes.length);
      setPendingRocks(rocks.length);
    } catch {
      // ignore on SSR
    }
  }, []);

  const syncOfflineRocks = useCallback(async (uid: string) => {
    const queued = await listOfflineRockQueue(uid);
    let identified = 0;
    let lastError = "";
    for (const item of queued) {
      if (!item.photoBase64) {
        lastError = "Queued image is missing.";
        continue;
      }
      const res = await identifyRockWithAi({
        userId: uid,
        captureId: item.localId,
        capturedAt: item.capturedAt,
        live: item.live,
        mimeType: item.mime,
        photoBase64: item.photoBase64,
        lat: item.lat,
        lng: item.lng,
        trailId: item.trailId,
        expectedRocks: item.expectedRocks,
      });
      if (res.error) {
        lastError = res.error;
        continue;
      }
      if (res.is_rock === false) {
        await removeOfflineRockScan(uid, item.localId);
        continue;
      }
      if (res.rock_name) {
        const saved = await saveRockSpecimen({
          captureId: item.localId,
          capturedAt: item.capturedAt,
          parkId: item.parkId,
          publicHighlights: item.publicHighlights ?? false,
          userId: uid,
          trailId: item.trailId,
          rockName: item.chosenName ?? res.rock_name,
          category: res.category,
          rarity: res.rarity ?? "Common",
          confidence: res.confidence ?? null,
          geologyUnit: res.geology_unit,
          geologyAge: res.geology_age,
          geologyNote: res.geology_note,
          photoUri:
            "data:" +
            (item.mime || "image/jpeg") +
            ";base64," +
            item.photoBase64,
          lat: item.lat,
          lng: item.lng,
          matchedHunt: Boolean(res.matched_hunt_name),
        });
        if (!saved) {
          lastError = "Could not save. Will retry.";
          continue;
        }
        await removeOfflineRockScan(uid, item.localId);
        identified++;
      }
    }
    return { identified, lastError };
  }, []);

  const syncNow = useCallback(async () => {
    if (!supabase) return;
    const uid = (await supabase.auth.getSession()).data.session?.user.id;
    if (!uid || running.current.has(uid)) return;
    running.current.add(uid);
    setSyncing(true);
    try {
      const {
        data: { user: u },
      } = await supabase.auth.getUser();
      if (u?.id !== uid) return;
      const res = await syncAllPendingHikes(uid);
      const rockRes = u
        ? await syncOfflineRocks(u.id)
        : { identified: 0, lastError: "" };
      if ((await supabase.auth.getSession()).data.session?.user.id !== uid)
        return;
      const remainingRocks = (await listOfflineRockQueue(uid)).length;
      setPendingHikes(res.remainingCount);
      setPendingRocks(remainingRocks);

      const parts: string[] = [];
      if (res.syncedCount > 0) {
        parts.push(
          `Synced ${res.syncedCount} ${res.syncedCount === 1 ? "hike" : "hikes"} (${res.verifiedCount} verified)`,
        );
      }
      if (rockRes.identified > 0) {
        parts.push(
          `Identified ${rockRes.identified} queued ${rockRes.identified === 1 ? "rock" : "rocks"}`,
        );
      }
      if (parts.length) {
        setLastSyncNote(parts.join(" · ") + ".");
      } else if (rockRes.lastError) {
        setLastSyncNote(`Rock scanner issue: ${rockRes.lastError}`);
      } else if (res.remainingCount + remainingRocks > 0) {
        setLastSyncNote("Offline items waiting for connection.");
      } else {
        setLastSyncNote("Everything synced.");
      }
    } catch {
      setLastSyncNote("Offline items waiting for connection.");
    } finally {
      running.current.delete(uid);
      setSyncing(running.current.size > 0);
    }
  }, [syncOfflineRocks]);

  const refreshProfile = useCallback(async () => {
    if (!supabase || !user) return;
    const prof = await ensureAndLoadProfile(user);
    if (prof) setProfile(prof);
  }, [user]);

  useEffect(() => {
    // Hydrate cached profile immediately for zero-signal cold launches
    void AsyncStorage.getItem(PROFILE_CACHE_KEY)
      .then(async (raw) => {
        if (raw) {
          const cached = JSON.parse(raw) as UserProfile;
          if (
            (await supabase?.auth.getSession())?.data.session?.user.id !==
            cached.id
          )
            return;
          setProfile((prev) => prev ?? cached);
          setSoundscapeEnabled(cached.audio_enabled ?? true);
        }
      })
      .catch(() => {});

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
        setProfile((prev) => (prev?.id === u?.id ? prev : null));
        if (u) {
          void ensureAndLoadProfile(u).then((p) => {
            if (mounted && p) setProfile(p);
            if (mounted) setLoading(false);
            void registerPushToken(u.id);
            void syncNow();
          });
        } else {
          setProfile(null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const u = session?.user ?? null;
        setUser(u);
        setProfile((prev) => (prev?.id === u?.id ? prev : null));
        if (u) {
          void ensureAndLoadProfile(u).then((p) => {
            if (mounted && p) setProfile(p);
            void registerPushToken(u.id);
            void syncNow();
          });
        } else {
          setProfile(null);
          void AsyncStorage.removeItem(PROFILE_CACHE_KEY);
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
    async (
      email: string,
      password: string,
      displayName?: string,
      handle?: string,
    ) => {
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
        const prof = await ensureAndLoadProfile(data.user, displayName, handle);
        if (prof) setProfile(prof);
        return {};
      }
      return { needsConfirmation: true };
    },
    [],
  );

  const signInWithApple = useCallback(async () => {
    if (!supabase) return { error: "Supabase is not configured." };
    if (Platform.OS !== "ios") {
      return { error: "Sign in with Apple is available on iPhone & iPad." };
    }
    try {
      const AppleAuth = await import("expo-apple-authentication");
      const cred = await AppleAuth.signInAsync({
        requestedScopes: [
          AppleAuth.AppleAuthenticationScope.FULL_NAME,
          AppleAuth.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!cred.identityToken) {
        return { error: "Apple sign-in did not return an identity token." };
      }
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: "apple",
        token: cred.identityToken,
      });
      if (error) return { error: error.message };
      if (data.user) {
        const fullName = [cred.fullName?.givenName, cred.fullName?.familyName]
          .filter(Boolean)
          .join(" ");
        const prof = await ensureAndLoadProfile(
          data.user,
          fullName || undefined,
        );
        if (prof) setProfile(prof);
      }
      return {};
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code === "ERR_REQUEST_CANCELED") return {};
      return { error: "Apple sign-in unavailable. Use Email & Password below." };
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return { error: "Supabase is not configured." };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    return error ? { error: error.message } : {};
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!supabase || !user) return { error: "Not signed in." };
      const cleanedPatch: Record<string, unknown> = {
        ...patch,
        updated_at: new Date().toISOString(),
      };
      if (typeof patch.handle === "string") {
        cleanedPatch.handle = cleanHandle(patch.handle, user.id);
      }
      const { data, error } = await supabase
        .from("profiles")
        .update(cleanedPatch)
        .eq("id", user.id)
        .select("*")
        .single();
      if (error) return { error: error.message };
      if (data) {
        const prof = data as UserProfile;
        setProfile(prof);
        setSoundscapeEnabled(prof.audio_enabled ?? true);
        void AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(prof));
      }
      return {};
    },
    [user],
  );

  const uploadAvatar = useCallback(
    async (localUri: string) => {
      if (!user) return { error: "Not signed in." };
      const url = await uploadImageToBucket("avatars", user.id, localUri);
      if (!url) return { error: "Avatar upload failed." };
      return updateProfile({ avatar_url: url });
    },
    [user, updateProfile],
  );

  const deleteAccount = useCallback(async () => {
    const res = await deleteMyAccountRemote();
    if (res.error) return res;
    await supabase?.auth.signOut();
    await AsyncStorage.removeItem(PROFILE_CACHE_KEY);
    setUser(null);
    setProfile(null);
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    await AsyncStorage.removeItem(PROFILE_CACHE_KEY);
    setProfile(null);
    setLastSyncNote("");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        user,
        profile: profile?.id === user?.id ? profile : null,
        loading,
        pendingHikes,
        pendingRocks,
        syncing,
        lastSyncNote,
        signIn,
        signUp,
        signInWithApple,
        resetPassword,
        updateProfile,
        uploadAvatar,
        deleteAccount,
        signOut,
        refreshProfile,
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
