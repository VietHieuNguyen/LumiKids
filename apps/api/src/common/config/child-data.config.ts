import { registerAs } from '@nestjs/config';
import { z } from 'zod';
import { parseChildDataKey } from '../crypto/child-data-cipher.js';

const environmentSchema = z.object({
  CHILD_DATA_KEY: z.string().min(1, 'CHILD_DATA_KEY is required: 32 bytes, base64.'),
});

/** Key for child name and date of birth. Required at startup; it never leaves the server. */
export default registerAs('childData', () => {
  const environment = environmentSchema.parse(process.env);
  return { key: parseChildDataKey(environment.CHILD_DATA_KEY) };
});
