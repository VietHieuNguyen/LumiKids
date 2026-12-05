import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const schema = z.record(z.string().min(1), z.strictObject({
  input: z.number().finite().nonnegative().max(10000),
  output: z.number().finite().nonnegative().max(10000),
  cached: z.number().finite().nonnegative().max(10000),
  version: z.string().min(1).max(100),
}));
export default registerAs('usagePricing', () => {
  try { return schema.parse(JSON.parse(process.env.AI_USAGE_PRICING_JSON || '{}')); }
  catch { throw new Error('Invalid AI_USAGE_PRICING_JSON: expected model -> { input, output, cached, version } in USD per million tokens.'); }
});
