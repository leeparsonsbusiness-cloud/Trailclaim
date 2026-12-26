import type { Biome } from "../../data/biomes";

export type SfxKind = "tap" | "rock" | "claim" | "message";

let enabled = true;
let webCrackleEl: HTMLAudioElement | null = null;
let crackleActive = false;

export function isSoundscapeEnabled(): boolean {
  return enabled;
}

export function setSoundscapeEnabled(next: boolean) {
  enabled = next;
  if (!next && webCrackleEl) {
    try {
      webCrackleEl.pause();
    } catch {
      // ignore
    }
  } else if (next && crackleActive && webCrackleEl) {
    void webCrackleEl.play().catch(() => {});
  }
}

export async function syncBiomeAmbient(_biome: Biome, _active: boolean) {
  // Web browsers block autoplay audio before user gesture; keep silent & clean on web preview.
}

export async function syncCampfireCrackle(active: boolean, _biome?: Biome) {
  crackleActive = active;
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  if (!active || !enabled) {
    try {
      webCrackleEl?.pause();
    } catch {
      // ignore
    }
    return;
  }
  try {
    if (!webCrackleEl) {
      // Resolve bundled asset cleanly on Expo Web
      const mod = require("../../assets/audio/campfire-crackle.m4a") as
        | string
        | { uri?: string; default?: string };
      const src =
        typeof mod === "string" ? mod : mod?.uri ?? mod?.default ?? "";
      if (!src) return;
      const el = new Audio(src);
      el.loop = true;
      el.volume = 0.14;
      webCrackleEl = el;
    }
    webCrackleEl.volume = 0.14;
    await webCrackleEl.play().catch(() => {
      // Browser autoplay policy may wait for user tap; ignore silently
    });
  } catch {
    // ignore
  }
}

export function playSfx(_kind: SfxKind) {
  if (!enabled) return;
}

export function hapticWarning() {
  // Native haptics on iOS/Android only
}

export function hapticSuccess() {
  // Native haptics on iOS/Android only
}
