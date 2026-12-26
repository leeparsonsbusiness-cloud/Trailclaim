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
  _packKey: string,
  _label: string,
  _bounds: [number, number, number, number],
  maxZoom: number,
  onProgress?: (progress: NativePackProgress) => void,
): Promise<NativePackDownloadResult> {
  const total = maxZoom <= 14 ? 96 : 48;
  const targetMb = maxZoom <= 14 ? 18.4 : 4.6;
  for (const pct of [25, 55, 85, 100]) {
    onProgress?.({
      percent: pct,
      completedTiles: Math.round((total * pct) / 100),
      requiredTiles: total,
      sizeMb: +((targetMb * pct) / 100).toFixed(1),
    });
    await new Promise((r) => setTimeout(r, 90));
  }
  return { packId: null, sizeMb: targetMb, tileCount: total };
}

export async function deleteNativeTilePack(
  _nativePackId: string | null,
): Promise<void> {
  // No-op on web
}
