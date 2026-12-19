// Node 22, raw 32-byte key outside the backup directory. Never print key material.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, openSync, readSync, readFileSync, statSync, fstatSync } from 'node:fs';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { basename, dirname } from 'node:path';

const [mode, path] = process.argv.slice(2);
const file = process.env.BACKUP_KEY_FILE;
const info = statSync(file);
if (!info.isFile() || info.size !== 32 || (info.mode & 0o077)) throw Error('Expected private 32-byte backup key');
const key = readFileSync(file);
const aad = Buffer.from('lumikids-v1/' + basename(dirname(path)).replace(/^\.pending-/, '') + '/' + basename(path));
if (mode === 'seal') {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad);
  const output = createWriteStream(path, { flags: 'wx', mode: 0o600 });
  output.write(iv);
  await pipeline(process.stdin, cipher, output, { end: false });
  output.end(cipher.getAuthTag());
} else if (mode === 'open' || mode === 'verify') {
  const fd = openSync(path, 'r');
  const size = fstatSync(fd).size;
  if (size <= 28) throw Error('Invalid archive size');
  const iv = Buffer.alloc(12);
  const tag = Buffer.alloc(16);
  if (readSync(fd, iv, 0, 12, 0) !== 12 || readSync(fd, tag, 0, 16, size - 16) !== 16) throw Error('Incomplete archive');
  // Authenticate the entire file before sending any bytes to a restore process.
  for (const discard of mode === 'verify' ? [true] : [true, false]) {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    const input = createReadStream(path, { fd, start: 12, end: size - 17, autoClose: false });
    const sink = discard ? new Writable({ write(_chunk, _encoding, done) { done(); } }) : process.stdout;
    await pipeline(input, decipher, sink);
  }
} else throw Error('Expected seal, verify or open');
