import { Inject, Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getStorageToken, ThrottlerGuard } from '@nestjs/throttler';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { PUBLIC_ROUTE } from '../../modules/auth/decorators/auth.decorators.js';

@Injectable()
export class PrivateRateLimitGuard extends ThrottlerGuard {
  constructor(@Inject(getStorageToken()) storage: ThrottlerStorage, @Inject(Reflector) reflector: Reflector) {
    super([{ name: 'private', limit: 120, ttl: 60_000 }], storage, reflector);
  }
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    return this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()]) === true;
  }
  protected override async getTracker(request: Record<string, unknown>): Promise<string> {
    const principal = request.principal as { userId?: string } | undefined;
    const child = request.child as { childId?: string } | undefined;
    if (principal?.userId) return `adult:${principal.userId}`;
    if (child?.childId) return `child:${child.childId}`;
    return super.getTracker(request);
  }
}
