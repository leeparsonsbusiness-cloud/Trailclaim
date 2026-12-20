export async function downloadNativeTilePack(
  _trailId: string,
  _trailName: string,
  _bounds: [number, number, number, number],
  onProgress?: (percent: number) => void,
): Promise<string | null> {
  onProgress?.(100);
  return null;
}
