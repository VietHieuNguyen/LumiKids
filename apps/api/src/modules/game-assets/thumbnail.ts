import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import sharp from 'sharp';

// Only derived images live here. Never store original bytes or skip access checks on cache hits.
export class ThumbnailCache {
  private readonly images = new Map<string, Buffer>();
  private readonly pending = new Map<string, Promise<Buffer>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;
  private bytes = 0;

  async get(key: string, read: () => Promise<Buffer | null>): Promise<Buffer> {
    const hit = this.images.get(key);
    if (hit) {
      this.images.delete(key);
      this.images.set(key, hit);
      return hit;
    }
    const underway = this.pending.get(key);
    if (underway) return underway;
    if (this.pending.size >= 32)
      throw new ServiceUnavailableException('Thumbnail queue full');
    const job = this.render(key, read).finally(() => this.pending.delete(key));
    this.pending.set(key, job);
    return job;
  }

  private async render(key: string, read: () => Promise<Buffer | null>) {
    if (this.active >= 2)
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.active++;
    try {
      const source = await read();
      if (!source) throw new NotFoundException('Missing asset');
      const image = await sharp(source, { limitInputPixels: 24_000_000 })
        .rotate()
        .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78, effort: 3 })
        .toBuffer()
        .catch(() => {
          throw new ServiceUnavailableException('Thumbnail unavailable');
        });
      this.images.set(key, image);
      this.bytes += image.length;
      while (this.bytes > 12 * 1024 * 1024 || this.images.size > 512) {
        const oldest = this.images.entries().next().value;
        if (!oldest) break;
        this.bytes -= oldest[1].length;
        this.images.delete(oldest[0]);
      }
      return image;
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
