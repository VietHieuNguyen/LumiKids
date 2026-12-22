import { ForbiddenException, Inject, Injectable, ServiceUnavailableException, mixin } from '@nestjs/common';
import type { CanActivate, ExecutionContext, Type } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Request } from 'express';
import authConfig from '../../../common/config/auth.config.js';

export function turnstileKeys() {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim() || null;
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() || null;
  if (Boolean(siteKey) !== Boolean(secret)) throw new ServiceUnavailableException();
  return { siteKey, secret };
}

export function turnstileGuard(action: 'register' | 'resend'): Type<CanActivate> {
  @Injectable()
  class TurnstileGuard implements CanActivate {
    constructor(@Inject(authConfig.KEY) private readonly config: ConfigType<typeof authConfig>) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const { secret } = turnstileKeys();
      if (!secret) return true;
      const request = context.switchToHttp().getRequest<Request>();
      const token = request.get('X-Turnstile-Token');
      if (!token || token.length > 2048) throw new ForbiddenException();
      let result: { success?: boolean; hostname?: string; action?: string };
      try {
        const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          body: new URLSearchParams({ secret, response: token }),
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) throw new Error();
        result = await response.json();
      } catch {
        throw new ServiceUnavailableException();
      }
      if (result?.success !== true || result.action !== action ||
          !this.config.origins.some(origin => new URL(origin).hostname === result.hostname)) {
        throw new ForbiddenException();
      }
      return true;
    }
  }
  return mixin(TurnstileGuard);
}
