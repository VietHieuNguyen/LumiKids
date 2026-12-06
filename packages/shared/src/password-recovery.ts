import { z } from 'zod';

export const forgotPasswordSchema = z.strictObject({
  email: z.email().max(254).trim().toLowerCase(),
});
export const resetPasswordSchema = forgotPasswordSchema.extend({
  code: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(10).max(128),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
