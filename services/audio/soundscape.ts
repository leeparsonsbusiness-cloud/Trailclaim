import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import type { Biome } from "../../data/biomes";

export type SfxKind = "tap" | "rock" | "claim" | "message";

const SFX_SOURCES: Record<SfxKind, number> = {
  tap: require("../../assets/audio/sfx-tap.m4a"),
  rock: require("../../assets/audio/sfx-rock.m4a"),
  claim: require("../../assets/audio/sfx-claim.m4a"),
  message: require("../../assets/audio/sfx-message.m4a"),
};

const CAMPFIRE_CRACKLE_SOURCE: number = require("../../assets/audio/campfire-crackle.m4a");

let audioEnabled = true;
let modeConfigured = false;
let ambientPlayer: AudioPlayer | null = null;
let currentAmbientBiomeId: string | null = null;
let campfirePlayer: AudioPlayer | null = null;
let campfireActive = false;

async function ensureAudioMode() {
  if (modeConfigured) return;
  modeConfigured = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: "mixWithOthers",
      shouldPlayInBackground: false,
    });
  } catch {
    // Non-fatal
  }
}

export function isSoundscapeEnabled(): boolean {
  return audioEnabled;
}

export function setSoundscapeEnabled(enabled: boolean) {
  audioEnabled = enabled;
  if (!enabled) {
    try {
      ambientPlayer?.pause();
    } catch {
      // ignore
    }
    try {
      campfirePlayer?.pause();
    } catch {
      // ignore
    }
  } else {
    try {
      if (campfireActive && campfirePlayer) {
        campfirePlayer.play();
        if (ambientPlayer) {
          ambientPlayer.volume = 0.09;
          ambientPlayer.play();
        }
      } else if (ambientPlayer) {
        ambientPlayer.volume = 0.22;
        ambientPlayer.play();
      }
    } catch {
      // ignore
    }
  }
}

export async function syncBiomeAmbient(biome: Biome, active: boolean) {
  if (!active || !audioEnabled) {
    if (ambientPlayer) {
      try {
        ambientPlayer.pause();
      } catch {
        // ignore
      }
    }
    return;
  }

  await ensureAudioMode();

  if (currentAmbientBiomeId === biome.id && ambientPlayer) {
    try {
      ambientPlayer.play();
    } catch {
      // ignore
    }
    return;
  }

  if (ambientPlayer) {
    try {
      ambientPlayer.pause();
      ambientPlayer.remove();
    } catch {
      // ignore
    }
    ambientPlayer = null;
  }

  try {
    const player = createAudioPlayer(biome.audio);
    player.loop = true;
    player.volume = 0.24;
    player.play();
    ambientPlayer = player;
    currentAmbientBiomeId = biome.id;
  } catch {
    // Graceful silent fallback
  }
}

/**
 * Cozy stereo cedar campfire crackle layered with subtle biome-matched night ambience
 * while on the Campfire screen. Automatically pauses cleanly when leaving or muted.
 */
export async function syncCampfireCrackle(active: boolean, biome?: Biome) {
  campfireActive = active;
  if (!active || !audioEnabled) {
    if (campfirePlayer) {
      try {
        campfirePlayer.pause();
      } catch {
        // ignore
      }
    }
    if (!active && ambientPlayer) {
      try {
        ambientPlayer.pause();
      } catch {
        // ignore
      }
    }
    return;
  }

  await ensureAudioMode();

  // Layer subtle biome night ambience underneath the crackling cedar fire (10% volume)
  if (biome) {
    await syncBiomeAmbient(biome, true);
    if (ambientPlayer) {
      try {
        ambientPlayer.volume = 0.09;
      } catch {
        // ignore
      }
    }
  }

  if (campfirePlayer) {
    try {
      campfirePlayer.volume = 0.22;
      campfirePlayer.play();
    } catch {
      // ignore
    }
    return;
  }

  try {
    const player = createAudioPlayer(CAMPFIRE_CRACKLE_SOURCE);
    player.loop = true;
    player.volume = 0.22;
    player.play();
    campfirePlayer = player;
  } catch {
    // Graceful silent fallback
  }
}

export function playSfx(kind: SfxKind) {
  // Always pair subtle native Taptic feedback cleanly
  try {
    if (kind === "tap") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (kind === "rock" || kind === "claim") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === "message") {
      void Haptics.selectionAsync();
    }
  } catch {
    // ignore on unsupported devices
  }

  if (!audioEnabled) return;

  void ensureAudioMode().then(() => {
    try {
      const p = createAudioPlayer(SFX_SOURCES[kind]);
      p.volume = kind === "claim" ? 0.55 : 0.42;
      p.play();
      setTimeout(() => {
        try {
          p.remove();
        } catch {
          // ignore
        }
      }, 1800);
    } catch {
      // ignore
    }
  });
}

export function hapticWarning() {
  try {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // ignore
  }
}

export function hapticSuccess() {
  try {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // ignore
  }
}
