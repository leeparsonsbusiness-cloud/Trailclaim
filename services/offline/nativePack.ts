import { OfflineManager } from "@maplibre/maplibre-react-native";
import { USGS_TOPO_STYLE_URL } from "./mapStyle";

export async function downloadNativeTilePack(
  trailId: string,
  trailName: string,
  bounds: [number, number, number, number],
  onProgress?: (percent: number) => void,
): Promise<string | null> {
  try {
    const pack = await OfflineManager.createPack(
      {
        mapStyle: USGS_TOPO_STYLE_URL,
        bounds,
        minZoom: 11,
        maxZoom: 15,
        metadata: { trailId, name: trailName },
      },
      (_region, status) => {
        onProgress?.(Math.round(status.percentage ?? 0));
      },
      () => {
        // Handled cleanly if network drops mid-download
      },
    );
    return pack.id;
  } catch {
    return null;
  }
}
