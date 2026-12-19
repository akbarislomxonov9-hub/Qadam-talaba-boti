import fs from 'fs';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

const CANVAS_SIZE = 512;
const INNER_ART_SIZE = 248;
const CORNER_RADIUS = 46;

function roundedRectAlpha(x: number, y: number, w: number, h: number, r: number): number {
  const cx = Math.min(Math.max(x, r), w - r - 1);
  const cy = Math.min(Math.max(y, r), h - r - 1);
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= r - 0.8) return 1;
  if (dist >= r + 0.8) return 0;
  return Math.max(0, Math.min(1, (r + 0.8 - dist) / 1.6));
}

/**
 * Generates a Telegram-compliant 512x512 transparent PNG sticker with compact
 * centered artwork (~248px) so Telegram displays a clean, small sticker bubble
 * instead of a giant full-width photo.
 */
export function buildSmallStickerPng(absJpgPath: string): Buffer | null {
  try {
    if (!fs.existsSync(absJpgPath)) return null;
    const rawBuf = fs.readFileSync(absJpgPath);
    const decoded = jpeg.decode(rawBuf, { useTArray: true, maxMemoryUsageInMB: 64 });
    if (!decoded || decoded.width <= 0 || decoded.height <= 0) return null;

    const srcW = decoded.width;
    const srcH = decoded.height;
    const srcData = decoded.data;

    // Fit artwork proportionally inside INNER_ART_SIZE
    const scale = Math.min(INNER_ART_SIZE / srcW, INNER_ART_SIZE / srcH);
    const dstW = Math.max(32, Math.round(srcW * scale));
    const dstH = Math.max(32, Math.round(srcH * scale));
    const offsetX = Math.floor((CANVAS_SIZE - dstW) / 2);
    const offsetY = Math.floor((CANVAS_SIZE - dstH) / 2);
    const radius = Math.min(CORNER_RADIUS, Math.floor(Math.min(dstW, dstH) / 4));

    const png = new PNG({ width: CANVAS_SIZE, height: CANVAS_SIZE });
    // Clear transparent canvas
    png.data.fill(0);

    for (let y = 0; y < dstH; y++) {
      const sy = Math.min(srcH - 1, Math.floor((y + 0.5) * (srcH / dstH)));
      const sy1 = Math.min(srcH - 1, sy + 1);
      const fy = Math.max(0, Math.min(1, (y + 0.5) * (srcH / dstH) - sy));
      const py = offsetY + y;

      for (let x = 0; x < dstW; x++) {
        const mask = roundedRectAlpha(x, y, dstW, dstH, radius);
        if (mask <= 0.005) continue;

        const sx = Math.min(srcW - 1, Math.floor((x + 0.5) * (srcW / dstW)));
        const sx1 = Math.min(srcW - 1, sx + 1);
        const fx = Math.max(0, Math.min(1, (x + 0.5) * (srcW / dstW) - sx));

        const i00 = (sy * srcW + sx) * 4;
        const i10 = (sy * srcW + sx1) * 4;
        const i01 = (sy1 * srcW + sx) * 4;
        const i11 = (sy1 * srcW + sx1) * 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const r = Math.round(
          srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
        );
        const g = Math.round(
          srcData[i00 + 1] * w00 +
            srcData[i10 + 1] * w10 +
            srcData[i01 + 1] * w01 +
            srcData[i11 + 1] * w11
        );
        const b = Math.round(
          srcData[i00 + 2] * w00 +
            srcData[i10 + 2] * w10 +
            srcData[i01 + 2] * w01 +
            srcData[i11 + 2] * w11
        );

        const outIdx = (py * CANVAS_SIZE + (offsetX + x)) * 4;
        png.data[outIdx] = r;
        png.data[outIdx + 1] = g;
        png.data[outIdx + 2] = b;
        png.data[outIdx + 3] = Math.round(255 * mask);
      }
    }

    const outBuf = PNG.sync.write(png, { deflateLevel: 6 });
    return outBuf.length <= 500 * 1024 ? outBuf : null;
  } catch {
    return null;
  }
}
