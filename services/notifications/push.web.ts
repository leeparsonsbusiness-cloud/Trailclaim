import { supabase } from "../supabase/client";

export async function registerPushToken(_userId: string): Promise<string | null> {
  return null;
}

export function subscribeNotificationTap(
  _onOpen: (data: Record<string, unknown>) => void,
): () => void {
  return () => {};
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
    // Non-blocking
  }
}
