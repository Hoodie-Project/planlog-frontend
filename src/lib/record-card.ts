import type { RecordDto } from "@/api/platform";

export function formatRecordDate(value: string) {
  return value.slice(0, 10).replaceAll("-", ".");
}

export function formatRecordNights(nights: number | null) {
  if (nights === null) return null;
  return nights === 0 ? "당일치기" : `${nights}박 ${nights + 1}일`;
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (context.measureText(line + char).width > maxWidth && line) {
      lines.push(line);
      line = char.trimStart();
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1].slice(0, -1)}…`];
}

/** 기록 카드를 공유용 PNG(1080×1350)로 그린다. */
export async function renderRecordCard(record: RecordDto): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("이미지를 만들 수 없는 브라우저예요.");

  await document.fonts?.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

  context.fillStyle = "#ffeaee";
  context.fillRect(0, 0, 1080, 1350);
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.roundRect(72, 72, 936, 1206, 48);
  context.fill();

  context.fillStyle = "#f30031";
  context.font = font(800, 48);
  context.fillText("PLANLOG", 144, 196);
  context.fillStyle = "#767676";
  context.font = font(500, 36);
  context.fillText(`${formatRecordDate(record.travelDate)} · ${record.location}`.slice(0, 34), 144, 300);

  context.fillStyle = "#111111";
  context.font = font(700, 64);
  let y = 400;
  for (const line of wrapText(context, record.title, 792, 3)) {
    context.fillText(line, 144, y);
    y += 88;
  }

  if (record.mood) {
    context.fillStyle = "#ff1f4c";
    context.font = font(700, 40);
    context.fillText(`#${record.mood}`, 144, y + 20);
    y += 80;
  }
  context.fillStyle = "#505050";
  context.font = font(500, 44);
  y += 40;
  for (const line of wrapText(context, `“${record.note}”`, 792, 5)) {
    context.fillText(line, 144, y);
    y += 68;
  }

  // 남는 자리에 방문한 곳을 적는다. 긴 후기와 겹치지 않도록 들어갈 줄 수만큼만 그린다.
  const listTop = Math.max(y + 60, 700);
  const maxPlaces = Math.min(4, Math.floor((1080 - listTop) / 68) - 1);
  const placeNames = record.stamps.map((stamp) => stamp.title);
  if (placeNames.length && maxPlaces > 0) {
    context.fillStyle = "#ff1f4c";
    context.font = font(700, 34);
    context.fillText("다녀온 곳", 144, listTop);
    placeNames.slice(0, maxPlaces).forEach((name, index) => {
      const lineY = listTop + 68 * (index + 1);
      context.fillStyle = "#ff1f4c";
      context.beginPath();
      context.arc(154, lineY - 13, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#111111";
      context.font = font(600, 40);
      const rest = placeNames.length - maxPlaces;
      const suffix = index === maxPlaces - 1 && rest > 0 ? ` 외 ${rest}곳` : "";
      context.fillText(`${wrapText(context, name, 700 - context.measureText(suffix).width, 1)[0]}${suffix}`, 184, lineY);
    });
  }

  const stats = [
    record.spotCount !== null ? `장소 ${record.spotCount}곳` : null,
    record.stamps.length ? `스탬프 ${record.stamps.length}개` : null,
    record.totalDistance !== null ? `${(record.totalDistance / 1000).toFixed(1)}km` : null,
    formatRecordNights(record.nights),
  ].filter(Boolean);
  context.fillStyle = "#e5e5ec";
  context.fillRect(144, 1120, 792, 2);
  context.fillStyle = "#111111";
  context.font = font(600, 38);
  context.fillText(stats.join("  ·  ") || "강원도 여행 기록", 144, 1196);

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지를 만들지 못했어요."))), "image/png"));
}
