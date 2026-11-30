import { inflateSync } from 'node:zlib';

/** Visible part of a picture as fractions of its width/height (0..1), for trimming transparent margins. */
export interface VisualBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
/** Bytes per pixel for 8-bit, non-palette colour types. */
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 };
/** Index of the alpha byte inside a pixel, for colour types that have one. */
const ALPHA_OFFSET: Record<number, number> = { 4: 1, 6: 3 };

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

const round = (value: number) => Math.round(value * 10000) / 10000;

/**
 * Bounding box of the pixels whose alpha is above `threshold`, read from a non-interlaced 8-bit PNG.
 * Pictures without an alpha channel are fully visible. Returns null for formats it does not read
 * (palette, 16-bit, interlaced) or a fully transparent picture, so callers never guess.
 */
export function pngVisualBounds(png: Buffer, threshold = 8): VisualBounds | null {
  if (png.length < 33 || !png.subarray(0, 8).equals(SIGNATURE)) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let interlace = 0;
  const data: Buffer[] = [];
  while (offset + 8 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('latin1', offset + 4, offset + 8);
    const body = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      bitDepth = body[8];
      colorType = body[9];
      interlace = body[12];
    } else if (type === 'IDAT') data.push(body);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  const channels = CHANNELS[colorType];
  if (!channels || bitDepth !== 8 || interlace !== 0 || !width || !height) return null;
  const alphaAt = ALPHA_OFFSET[colorType];
  if (alphaAt === undefined) return { left: 0, top: 0, right: 1, bottom: 1 };

  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  if (raw.length < height * (stride + 1)) return null;
  let previous = Buffer.alloc(stride);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1);
    const filter = raw[start];
    const line = Buffer.from(raw.subarray(start + 1, start + 1 + stride));
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? line[i - channels] : 0;
      const up = previous[i];
      const upLeft = i >= channels ? previous[i - channels] : 0;
      const value =
        filter === 1
          ? left
          : filter === 2
            ? up
            : filter === 3
              ? (left + up) >> 1
              : filter === 4
                ? paeth(left, up, upLeft)
                : 0;
      line[i] = (line[i] + value) & 0xff;
    }
    for (let x = 0; x < width; x++) {
      if (line[x * channels + alphaAt] <= threshold) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    previous = line;
  }
  if (maxX < 0) return null;
  return {
    left: round(minX / width),
    top: round(minY / height),
    right: round((maxX + 1) / width),
    bottom: round((maxY + 1) / height),
  };
}
