import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { supabase } from "../supabase/client";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerPushToken(userId: string): Promise<string | null> {
  if (!Device.isDevice || !supabase) return null;

  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== "granted") return null;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Trailclaim",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      "94752de5-ae7b-483c-a36c-91b46321d296";
    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenRes.data;
    if (!token) return null;

    await supabase.from("push_tokens").upsert(
      {
        user_id: userId,
        expo_push_token: token,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "expo_push_token" },
    );

    return token;
  } catch {
    return null;
  }
}

export function subscribeNotificationTap(
  onOpen: (data: Record<string, unknown>) => void,
): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    const data = res.notification.request.content.data as Record<string, unknown> | undefined;
    if (data) onOpen(data);
  });
  return () => sub.remove();
}

export async function dispatchPush(payload: {
  recipient_user_id: string;
  kind:
    | "message"
    | "friend_request"
    | "friend_accepted"
    | "event_rsvp"
    | "cheer"
    | "rock_identified";
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.functions.invoke("send-push-notification", { body: payload });
  } catch {
    // Non-blocking best-effort push
  }
}
