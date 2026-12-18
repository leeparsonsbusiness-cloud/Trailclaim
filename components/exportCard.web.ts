import { Asset } from "expo-asset";
import { type View } from "react-native";
import { cream, pine, gold, serif, ui } from "../theme/tokens";
import type { CardInfo } from "../data/hikes";

// WebKit can omit CSS background images from an SVG foreignObject snapshot.
// Paint the framed 4:5 Summit Claim Card directly so export is independent of DOM scaling.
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

  // Outer warm cream mat + Deep Pine card + thin Claim Gold inner frame
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = pine;
  ctx.fillRect(28, 28, 1024, 1294);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 984, 1254);

  // Header
  ctx.fillStyle = cream;
  ctx.font = "600 26px " + ui + ", sans-serif";
  ctx.fillText(info.badge.toUpperCase(), 80, 108);

  // Framed hero photo
  const photoTop = 140;
  const photoH = 560;
  ctx.save();
  ctx.beginPath();
  ctx.rect(50, photoTop, 980, photoH);
  ctx.clip();
  const scale = Math.max(980 / image.naturalWidth, photoH / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, 540 - w / 2, photoTop + (photoH - h) / 2, w, h);
  // Subtle glowing gold route accent
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.shadowColor = gold;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(490, photoTop + photoH);
  ctx.bezierCurveTo(600, photoTop + 420, 420, photoTop + 290, 560, photoTop + 120);
  ctx.stroke();
  ctx.restore();

  // Trail title
  ctx.fillStyle = cream;
  ctx.font = "64px " + serif + ", serif";
  ctx.textAlign = "center";
  ctx.fillText(info.name.toUpperCase(), 540, 788, 900);

  // Gold rules + Stats
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 834);
  ctx.lineTo(984, 834);
  ctx.moveTo(96, 1016);
  ctx.lineTo(984, 1016);
  ctx.stroke();

  ctx.font = "500 44px monospace";
  ctx.fillStyle = cream;
  ctx.fillText(info.stats, 540, 940, 900);

  if (info.parkSummary) {
    ctx.font = "500 28px monospace";
    ctx.fillStyle = cream;
    ctx.fillText(info.parkSummary, 540, 1084, 900);
  }

  // Footer
  ctx.textAlign = "left";
  ctx.font = "24px monospace";
  ctx.fillStyle = "#c8d1c9";
  ctx.fillText(info.park.toUpperCase(), 84, 1244, 580);
  ctx.textAlign = "right";
  ctx.font = "34px " + serif + ", serif";
  ctx.fillStyle = cream;
  ctx.fillText("TRAILCLAIM", 996, 1244);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "Trailclaim-Claim-Card.png";
  link.click();
}
