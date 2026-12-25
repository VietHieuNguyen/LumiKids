import sharp from 'sharp';
import { ThumbnailCache } from './thumbnail.js';

describe('private library thumbnails', () => {
  it('preserves original bytes, transparency and proportions and coalesces downloads', async () => {
    const source = await sharp({
      create: { width: 800, height: 400, channels: 4, background: '#22994480' },
    })
      .png()
      .toBuffer();
    const copy = Buffer.from(source);
    const cache = new ThumbnailCache();
    const read = vi.fn(async () => source);
    const [a, b] = await Promise.all([
      cache.get('x', read),
      cache.get('x', read),
    ]);
    expect(await sharp(a).metadata()).toMatchObject({
      format: 'webp',
      width: 256,
      height: 128,
      hasAlpha: true,
    });
    expect(a).toEqual(b);
    expect(await cache.get('x', read)).toEqual(a);
    expect(read).toHaveBeenCalledTimes(1);
    expect(source.equals(copy)).toBe(true);
  });

  it('limits cold reads and lets missing images be retried', async () => {
    const cache = new ThumbnailCache();
    let active = 0,
      peak = 0;
    const read = async () => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      return null;
    };
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        expect(cache.get(String(i), read)).rejects.toMatchObject({
          status: 404,
        }),
      ),
    );
    expect(peak).toBe(2);
    await expect(
      cache.get('1', async () => Buffer.from('bad')),
    ).rejects.toMatchObject({ status: 503 });
  });
});
