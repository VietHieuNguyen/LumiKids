import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createWriteStream } from 'node:fs';
import { finished } from 'node:stream/promises';

// Use the ZIP implementation already bundled with the pinned Playwright dependency.
const require = createRequire(import.meta.url);
const requirePlaywright = createRequire(require.resolve('@playwright/test'));
const { yauzl, yazl } = require(join(dirname(requirePlaywright.resolve('playwright-core/package.json')), 'lib/zipBundle.js'));

export async function sanitizeTrace(input, output, secrets) {
  const archive = await new Promise((resolve, reject) => yauzl.open(input, { lazyEntries: true }, (error, zip) => error ? reject(error) : resolve(zip)));
  const zip = new yazl.ZipFile();
  const out = createWriteStream(output, { flags: 'wx' });
  zip.outputStream.pipe(out);
  function clean(value) {
    if (typeof value === 'string') {
      let text = value;
      for (const secret of secrets.filter(Boolean)) text = text.split(secret).join('[redacted]');
      return text.replace(/Bearer\s+[^\s"<>]+/gi, 'Bearer [redacted]').replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-token]');
    }
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, /^(headers|cookies|storageState|postData)$/i.test(key) ? '[redacted]' : clean(item)]));
    return value;
  }
  try {
    await new Promise((resolve, reject) => {
      archive.on('error', reject); archive.on('end', resolve);
      archive.on('entry', async entry => {
        try {
          // No HTTP archive, response bodies or DOM snapshot resource blobs are retained.
          if (entry.fileName.endsWith('.network')) zip.addBuffer(Buffer.alloc(0), entry.fileName);
          else if (entry.fileName.endsWith('.trace') || /^resources\/[\w.-]+\.(jpeg|png)$/.test(entry.fileName)) {
            const stream = await new Promise((resolveStream, rejectStream) => archive.openReadStream(entry,
              (error, readable) => error ? rejectStream(error) : resolveStream(readable)));
            const chunks = []; for await (const chunk of stream) chunks.push(chunk);
            let buffer = Buffer.concat(chunks);
            if (entry.fileName.endsWith('.trace')) buffer = Buffer.from(buffer.toString('utf8').split('\n').filter(Boolean)
              .map(line => JSON.stringify(clean(JSON.parse(line)))).join('\n') + '\n');
            zip.addBuffer(buffer, entry.fileName);
          }
          archive.readEntry();
        } catch (error) { reject(error); }
      });
      archive.readEntry();
    });
    zip.end(); await finished(out);
  } catch (error) { archive.close(); out.destroy(); throw error; }
}
