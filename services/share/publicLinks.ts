import { Platform, Share } from "react-native";

export const PRODUCTION_WEB_ORIGIN =
  "https://trailclaim-leeparsonsbusiness-clouds-projects.vercel.app";

export function getPublicWebOrigin(): string {
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin.startsWith("http")
  ) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return PRODUCTION_WEB_ORIGIN;
}

export function buildTrailShareUrl(trailId: string): string {
  return `${getPublicWebOrigin()}/?trail=${encodeURIComponent(trailId)}`;
}

export function buildPublicShareUrl(slug: string): string {
  return `${getPublicWebOrigin()}/?share=${encodeURIComponent(slug)}`;
}

export function buildProfileShareSlug(handle: string | null | undefined, userId: string): string {
  const clean = (handle || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 28);
  return clean ? `u-${clean}` : `u-${userId.slice(0, 8)}`;
}

export async function shareOrCopyLink(params: {
  title: string;
  message: string;
  url: string;
}): Promise<{ status: "shared" | "copied" | "fallback"; url: string }> {
  const fullText = `${params.message}\n${params.url}`;

  if (Platform.OS === "web") {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: params.title,
          text: params.message,
          url: params.url,
        });
        return { status: "shared", url: params.url };
      }
    } catch {
      // User dismissed or browser blocked Web Share API; fall back to clipboard
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(params.url);
        return { status: "copied", url: params.url };
      }
    } catch {
      // Clipboard blocked in non-secure context; return fallback URL to display
    }
    return { status: "fallback", url: params.url };
  }

  try {
    await Share.share({
      title: params.title,
      message: fullText,
      url: params.url,
    });
    return { status: "shared", url: params.url };
  } catch {
    return { status: "fallback", url: params.url };
  }
}
