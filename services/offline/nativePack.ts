import { OfflineManager } from "@maplibre/maplibre-react-native";
import { USGS_TOPO_STYLE_URL } from "./mapStyle";

export interface NativePackProgress {
  percent: number;
  completedTiles: number;
  requiredTiles: number;
  sizeMb: number;
}

export interface NativePackDownloadResult {
  packId: string | null;
  sizeMb: number;
  tileCount: number;
  error?: string;
}

export async function downloadNativeTilePack(
  packKey: string,
  label: string,
  bounds: [number, number, number, number],
  maxZoom: number,
  onProgress?: (progress: NativePackProgress) => void,
): Promise<NativePackDownloadResult> {
  return new Promise((resolve) => {
    let settled = false;
    let lastBytes = 0;
    let lastTiles = 0;
    let createdId: string | null = null;

    const finish = (res: NativePackDownloadResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (createdId) OfflineManager.removeListener(createdId);
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({
        packId: createdId,
        sizeMb: Math.max(0.5, +(lastBytes / (1024 * 1024)).toFixed(1)),
        tileCount: lastTiles,
        error: createdId
          ? undefined
          : "Download timed out. Check connection and try again.",
      });
    }, 90000);

    OfflineManager.createPack(
      {
        mapStyle: USGS_TOPO_STYLE_URL,
        bounds,
        minZoom: 11,
        maxZoom,
        metadata: { packKey, name: label },
      },
      (region, status) => {
        createdId = region.id;
        lastBytes = status.completedResourceSize ?? lastBytes;
        const done = status.completedTileCount ?? status.completedResourceCount ?? 0;
        const total = Math.max(
          done,
          status.requiredResourceCount ?? 0,
        );
        lastTiles = done;
        const pct = Math.min(100, Math.round(status.percentage ?? 0));
        onProgress?.({
          percent: pct,
          completedTiles: done,
          requiredTiles: total,
          sizeMb: Math.max(0.1, +(lastBytes / (1024 * 1024)).toFixed(1)),
        });
        if (status.state === "complete" || pct >= 100) {
          finish({
            packId: region.id,
            sizeMb: Math.max(0.5, +(lastBytes / (1024 * 1024)).toFixed(1)),
            tileCount: done || total,
          });
        }
      },
      (_region, err) => {
        finish({
          packId: null,
          sizeMb: 0,
          tileCount: 0,
          error: err?.message || "Offline tile download failed.",
        });
      },
    )
      .then((pack) => {
        createdId = pack.id;
      })
      .catch((e: unknown) => {
        finish({
          packId: null,
          sizeMb: 0,
          tileCount: 0,
          error: e instanceof Error ? e.message : "Offline map unavailable.",
        });
      });
  });
}

export async function deleteNativeTilePack(
  nativePackId: string | null,
): Promise<void> {
  if (!nativePackId) return;
  try {
    await OfflineManager.deletePack(nativePackId);
  } catch {
    // Pack may already be absent
  }
}
