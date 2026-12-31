import { Asset } from "expo-asset";
import { type View } from "react-native";
import { cream, pine, gold, serif, ui } from "../theme/tokens";
import type { CardInfo } from "../data/hikes";

// WebKit can omit CSS background images from an SVG foreignObject snapshot.
// Paint framed 4:5 Hike Claim Cards & Rock Discovery Cards directly on canvas.
export async function exportCard(
  _view: React.ComponentRef<typeof View>,
  info: CardInfo,
) {
  const image = new window.Image();
  image.crossOrigin = "anonymous";
  image.src =
    typeof info.image === "string"
      ? info.image
      : Asset.fromModule(info.image).uri;
  await Promise.all([image.decode(), document.fonts.ready]).catch(() => {});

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

  // Header badge
  ctx.fillStyle = gold;
  ctx.font = "600 25px " + ui + ", sans-serif";
  ctx.fillText(info.badge.toUpperCase(), 80, 108);

  // Framed hero photo
  const photoTop = 140;
  const photoH = 560;
  ctx.save();
  ctx.beginPath();
  ctx.rect(50, photoTop, 980, photoH);
  ctx.clip();
  if (image.naturalWidth > 0 && image.naturalHeight > 0) {
    const scale = Math.max(980 / image.naturalWidth, photoH / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, 540 - w / 2, photoTop + (photoH - h) / 2, w, h);
  } else {
    ctx.fillStyle = "#244232";
    ctx.fillRect(50, photoTop, 980, photoH);
  }
  if (!info.isRockCard) {
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    ctx.shadowColor = gold;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(490, photoTop + photoH);
    ctx.bezierCurveTo(600, photoTop + 420, 420, photoTop + 290, 560, photoTop + 120);
    ctx.stroke();
  }
  ctx.restore();

  // Main title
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

  ctx.font = "500 40px monospace";
  ctx.fillStyle = cream;
  ctx.fillText(info.stats, 540, 940, 900);

  if (info.parkSummary) {
    ctx.font = "500 27px monospace";
    ctx.fillStyle = "#e8e3d6";
    ctx.fillText(info.parkSummary, 540, 1084, 900);
  }

  // Footer with organic trailclaim.com watermark
  ctx.textAlign = "left";
  ctx.font = "23px monospace";
  ctx.fillStyle = "#c8d1c9";
  ctx.fillText(info.park.toUpperCase(), 84, 1234, 580);
  ctx.font = "20px " + ui + ", sans-serif";
  ctx.fillStyle = gold;
  ctx.fillText(info.watermark || "trailclaim.com", 84, 1268);

  ctx.textAlign = "right";
  ctx.font = "34px " + serif + ", serif";
  ctx.fillStyle = cream;
  ctx.fillText("TRAILCLAIM", 996, 1252);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = info.filename || "Trailclaim-Claim-Card.png";
  link.click();
}
