var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { ForbiddenException, Inject, Injectable, UnauthorizedException, } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import authConfig from '../../../common/config/auth.config.js';
import { UsersService } from '../../users/users.service.js';
import { ChildAuthService, CHILD_TOKEN_USE } from '../child-auth.service.js';
import { CHILD_ROUTE, PUBLIC_ROUTE } from '../decorators/auth.decorators.js';
const claimsSchema = z.object({
    sub: z.uuid(),
    tokenUse: z.enum(['access', CHILD_TOKEN_USE]),
    iat: z.number().int(),
    exp: z.number().int(),
    jti: z.uuid(),
    sid: z.uuid().optional(),
});
let JwtAuthGuard = class JwtAuthGuard {
    reflector;
    jwt;
    users;
    children;
    config;
    constructor(reflector, jwt, users, children, config) {
        this.reflector = reflector;
        this.jwt = jwt;
        this.users = users;
        this.children = children;
        this.config = config;
    }
    async canActivate(context) {
        if (this.reflector.getAllAndOverride(PUBLIC_ROUTE, [
            context.getHandler(),
            context.getClass(),
        ]))
            return true;
        const request = context.switchToHttp().getRequest();
        const match = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? '');
        if (!match)
            throw new UnauthorizedException('Authentication is required.');
        let claims;
        try {
            const payload = await this.jwt.verifyAsync(match[1], {
                secret: this.config.secret,
                algorithms: ['HS256'],
                issuer: this.config.issuer,
                audience: this.config.audience,
                maxAge: `${this.config.accessTtlSeconds}s`,
            });
            claims = claimsSchema.parse(payload);
            if (claims.exp <= claims.iat ||
                claims.exp - claims.iat > this.config.accessTtlSeconds ||
                claims.iat > Math.floor(Date.now() / 1000))
                throw new Error('Invalid lifetime');
        }
        catch {
            throw new UnauthorizedException('Invalid or expired access token.');
        }
        const childRoute = this.reflector.getAllAndOverride(CHILD_ROUTE, [
            context.getHandler(),
            context.getClass(),
        ]);
        const childToken = claims.tokenUse === CHILD_TOKEN_USE;
        if (Boolean(childRoute) !== childToken)
            throw new ForbiddenException(childToken
                ? 'Children cannot use this route.'
                : 'This route is for children signed in with a login code.');
        if (childToken)
            request.child = await this.children.requireActiveChild(claims.sub, claims.sid);
        else {
            if (!claims.sid)
                throw new UnauthorizedException('Session has ended.');
            request.principal = await this.users.requireActivePrincipal(claims.sub, claims.sid);
        }
        return true;
    }
};
JwtAuthGuard = __decorate([
    Injectable(),
    __param(4, Inject(authConfig.KEY)),
    __metadata("design:paramtypes", [Reflector,
        JwtService,
        UsersService,
        ChildAuthService, void 0])
], JwtAuthGuard);
export { JwtAuthGuard };
//# sourceMappingURL=jwt-auth.guard.js.map