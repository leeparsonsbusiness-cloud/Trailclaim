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

let audioEnabled = true;
let modeConfigured = false;
let ambientPlayer: AudioPlayer | null = null;
let currentAmbientBiomeId: string | null = null;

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

export function setSoundscapeEnabled(enabled: boolean) {
  audioEnabled = enabled;
  if (!enabled && ambientPlayer) {
    try {
      ambientPlayer.pause();
    } catch {
      // ignore
    }
  } else if (enabled && ambientPlayer) {
    try {
      ambientPlayer.play();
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
