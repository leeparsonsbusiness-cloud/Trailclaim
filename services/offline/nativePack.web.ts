export interface NativePackDownloadResult {
  packId: string | null;
  sizeMb: number;
  error?: string;
}

export async function downloadNativeTilePack(
  _packKey: string,
  _label: string,
  _bounds: [number, number, number, number],
  _maxZoom: number,
  onProgress?: (percent: number) => void,
): Promise<NativePackDownloadResult> {
  onProgress?.(100);
  return { packId: null, sizeMb: 4.2 };
}

export async function deleteNativeTilePack(
  _nativePackId: string | null,
): Promise<void> {
  // No-op on web
}
