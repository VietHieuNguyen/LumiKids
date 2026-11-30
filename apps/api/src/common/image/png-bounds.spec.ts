import { deflateSync } from 'node:zlib';
import { pngVisualBounds } from './png-bounds.js';

function chunk(type: string, body: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  // The reader does not check CRCs, so a zero CRC keeps the fixture small.
  return Buffer.concat([length, Buffer.from(type, 'latin1'), body, Buffer.alloc(4)]);
}

/** An 8-bit PNG; `rows` are already-filtered scanlines including their filter byte. */
function png(width: number, height: number, colorType: number, rows: Buffer[]): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = colorType;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const rgba = (alphas: number[]) => Buffer.from(alphas.flatMap((a) => [10, 20, 30, a]));

describe('pngVisualBounds', () => {
  it('finds the opaque box inside transparent margins (unfiltered rows)', () => {
    const rows = [
      [0, 0, 0, 0],
      [0, 255, 255, 0],
      [0, 0, 255, 0],
      [0, 0, 0, 0],
    ].map((alphas) => Buffer.concat([Buffer.from([0]), rgba(alphas)]));
    expect(pngVisualBounds(png(4, 4, 6, rows))).toEqual({
      left: 0.25,
      top: 0.25,
      right: 0.75,
      bottom: 0.75,
    });
  });

  it('reverses Sub and Up filters before reading alpha', () => {
    // Row 0 (Sub): alphas 0, 0, 200 → deltas 0, 0, 200. Row 1 (Up): same as row 0 → zero deltas.
    const sub = Buffer.concat([Buffer.from([1]), rgba([0, 0, 200]).map((v, i) => (i < 4 ? v : 0))]);
    sub.set([10, 20, 30, 0, 246, 236, 226, 0, 0, 0, 0, 200], 1);
    const up = Buffer.concat([Buffer.from([2]), Buffer.alloc(12)]);
    expect(pngVisualBounds(png(3, 2, 6, [sub, up]))).toEqual({
      left: 0.6667,
      top: 0,
      right: 1,
      bottom: 1,
    });
  });

  it('treats a picture without alpha as fully visible and refuses what it cannot read', () => {
    const rgb = [Buffer.from([0, 1, 2, 3])];
    expect(pngVisualBounds(png(1, 1, 2, rgb))).toEqual({ left: 0, top: 0, right: 1, bottom: 1 });
    expect(pngVisualBounds(png(1, 1, 3, [Buffer.from([0, 0])]))).toBeNull(); // palette
    expect(pngVisualBounds(Buffer.from('not a png'))).toBeNull();
    expect(pngVisualBounds(png(2, 1, 6, [Buffer.concat([Buffer.from([0]), rgba([0, 0])])]))).toBeNull();
  });
});
