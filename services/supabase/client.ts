import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(url && key);

// Avoid touching window/AsyncStorage during static web SSR pre-rendering.
const storage =
  Platform.OS === "web" && typeof window === "undefined"
    ? undefined
    : AsyncStorage;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: Boolean(storage),
        detectSessionInUrl: false,
      },
    })
  : null;
