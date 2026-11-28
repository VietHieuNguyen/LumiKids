import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM for child personal data (name and date of birth). The stored form is
 * `v1:` + base64(iv[12] | tag[16] | ciphertext). A wrong key or a changed value fails to decrypt.
 */
const PREFIX = 'v1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function parseChildDataKey(value: string): Buffer {
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32) throw new Error('CHILD_DATA_KEY must be 32 bytes encoded as base64.');
  return key;
}

export function isSealed(value: string): boolean {
  return value.startsWith(PREFIX);
}

export function sealText(key: Buffer, plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function openText(key: Buffer, sealed: string): string {
  if (!isSealed(sealed)) throw new Error('Child data is not encrypted.');
  const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64');
  if (raw.length < IV_BYTES + TAG_BYTES) throw new Error('Encrypted child data is malformed.');
  const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, IV_BYTES));
  decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
}

/** The key from the environment, for scripts that build a PrismaService outside Nest. */
export function childDataKeyFromEnv(environment: NodeJS.ProcessEnv = process.env): Buffer {
  if (!environment.CHILD_DATA_KEY) throw new Error('CHILD_DATA_KEY is required.');
  return parseChildDataKey(environment.CHILD_DATA_KEY);
}
