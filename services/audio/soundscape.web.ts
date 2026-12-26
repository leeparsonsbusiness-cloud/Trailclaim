import type { Biome } from "../../data/biomes";

export type SfxKind = "tap" | "rock" | "claim" | "message";

let enabled = true;

export function setSoundscapeEnabled(next: boolean) {
  enabled = next;
}

export async function syncBiomeAmbient(_biome: Biome, _active: boolean) {
  // Web browsers block autoplay audio before user gesture; keep silent & clean on web preview.
}

export function playSfx(_kind: SfxKind) {
  if (!enabled) return;
}

export function hapticWarning() {
  // Native haptics on iOS/Android only
}
