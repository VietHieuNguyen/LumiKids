import { randomBytes } from 'node:crypto';
import { isSealed, openText, parseChildDataKey, sealText } from './child-data-cipher.js';

const key = randomBytes(32);

describe('child data cipher', () => {
  it('round-trips Vietnamese text and never stores it in clear', () => {
    const sealed = sealText(key, 'Nguyễn Bé An');
    expect(isSealed(sealed)).toBe(true);
    expect(sealed).not.toContain('Nguyễn');
    expect(openText(key, sealed)).toBe('Nguyễn Bé An');
  });

  it('uses a fresh IV, so equal values seal differently', () => {
    expect(sealText(key, '2021-05-01')).not.toBe(sealText(key, '2021-05-01'));
  });

  it('refuses a wrong key or a changed value', () => {
    const sealed = sealText(key, '2021-05-01');
    expect(() => openText(randomBytes(32), sealed)).toThrow();
    const bytes = Buffer.from(sealed.slice(3), 'base64');
    bytes[bytes.length - 1] ^= 1;
    const tampered = 'v1:' + bytes.toString('base64');
    expect(() => openText(key, tampered)).toThrow();
  });

  it('needs a 32-byte base64 key', () => {
    expect(parseChildDataKey(randomBytes(32).toString('base64')).length).toBe(32);
    expect(() => parseChildDataKey(randomBytes(16).toString('base64'))).toThrow(/32 bytes/);
  });
});
