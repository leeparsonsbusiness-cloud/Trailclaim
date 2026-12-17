import type { CardInfo } from "../data/hikes";
import type { View } from "react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
export async function exportCard(
  view: React.ComponentRef<typeof View>,
  _info: CardInfo,
) {
  const url = await captureRef(view, {
    format: "png",
    width: 1080,
    height: 1350,
    result: "tmpfile",
  });
  await Sharing.shareAsync(url, { mimeType: "image/png", UTI: "public.png" });
}
