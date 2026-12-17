import { Asset } from "expo-asset";
import { type View } from "react-native";
import { cream, pine, serif, ui } from "../theme/tokens";
import type { CardInfo } from "../data/hikes";

// WebKit can omit CSS background images from an SVG foreignObject snapshot.
// Paint the local plate directly so the export is independent of DOM scaling.
export async function exportCard(
  _view: React.ComponentRef<typeof View>,
  info: CardInfo,
) {
  const image = new window.Image();
  image.src = Asset.fromModule(info.image).uri;
  await Promise.all([image.decode(), document.fonts.ready]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas context");
  const scale = Math.max(1080 / image.naturalWidth, 1350 / image.naturalHeight);
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale;
  ctx.drawImage(image, (1080 - w) / 2, (1350 - h) / 2, w, h);
  const gradient = ctx.createLinearGradient(0, 0, 0, 1350);
  gradient.addColorStop(0, "#091810ad");
  gradient.addColorStop(0.4, "#09181000");
  gradient.addColorStop(1, pine);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = cream;
  ctx.font = "72px " + serif + ", serif";
  ctx.fillText("Trailclaim", 56, 114);
  ctx.font = "42px " + ui + ", sans-serif";
  ctx.fillText(info.stats, 56, 1284, 968);
  ctx.font = "36px " + ui + ", sans-serif";
  ctx.fillText(info.park, 56, 1212, 968);
  ctx.font = "80px " + serif + ", serif";
  const lines = [""];
  for (const word of info.name.split(" ")) {
    const line = lines[lines.length - 1];
    if (
      line &&
      lines.length < 2 &&
      ctx.measureText(line + " " + word).width > 968
    )
      lines.push(word);
    else lines[lines.length - 1] = [line, word].filter(Boolean).join(" ");
  }
  let y = 1125;
  for (const line of lines.reverse()) {
    ctx.fillText(line, 56, y, 968);
    y -= 94;
  }
  ctx.font = "32px " + ui + ", sans-serif";
  ctx.fillStyle = "#ffda73";
  ctx.fillText(info.badge, 56, y - 15, 968);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "Trailclaim.png";
  link.click();
}
