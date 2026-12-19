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
import { Inject, Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import childDataConfig from '../common/config/child-data.config.js';
import { openText, sealText } from '../common/crypto/child-data-cipher.js';
import databaseConfig from '../common/config/database.config.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { createStatementNameGenerator } from './statement-names.js';
const CHILD_PERSONAL_FIELDS = ['fullName', 'dob'];
function sealChildFields(key, data) {
    if (Array.isArray(data))
        return data.map((item) => sealChildFields(key, item));
    if (!data || typeof data !== 'object')
        return data;
    const row = { ...data };
    for (const field of CHILD_PERSONAL_FIELDS)
        if (typeof row[field] === 'string')
            row[field] = sealText(key, row[field]);
    return row;
}
function sealChildArgs(key, args) {
    const next = { ...args };
    if ('data' in next)
        next.data = sealChildFields(key, next.data);
    if ('create' in next)
        next.create = sealChildFields(key, next.create);
    if ('update' in next)
        next.update = sealChildFields(key, next.update);
    return next;
}
let PrismaService = class PrismaService extends PrismaClient {
    constructor(config, childData) {
        super({
            adapter: new PrismaPg({
                connectionString: config.url,
                ...(config.poolMax === undefined ? {} : { max: config.poolMax }),
                options: '-c timezone=UTC',
                connectionTimeoutMillis: 5000,
            }, { statementNameGenerator: createStatementNameGenerator() }),
            errorFormat: 'minimal',
            log: [],
        });
        const key = childData.key;
        const extended = this.$extends({
            query: {
                child: {
                    create: ({ args, query }) => query(sealChildArgs(key, args)),
                    createMany: ({ args, query }) => query(sealChildArgs(key, args)),
                    update: ({ args, query }) => query(sealChildArgs(key, args)),
                    updateMany: ({ args, query }) => query(sealChildArgs(key, args)),
                    upsert: ({ args, query }) => query(sealChildArgs(key, args)),
                },
            },
            result: {
                child: {
                    fullName: {
                        needs: { fullName: true },
                        compute: (child) => openText(key, child.fullName),
                    },
                    dob: {
                        needs: { dob: true },
                        compute: (child) => openText(key, child.dob),
                    },
                },
            },
        });
        Object.assign(extended, {
            onModuleInit: this.onModuleInit.bind(extended),
            onModuleDestroy: this.onModuleDestroy.bind(extended),
            checkConnection: this.checkConnection.bind(extended),
        });
        return extended;
    }
    async onModuleInit() {
        try {
            await this.$connect();
            await this.checkConnection();
        }
        catch {
            throw new Error('Cannot connect to PostgreSQL. Check the database and DATABASE_URL.');
        }
    }
    async onModuleDestroy() {
        try {
            await this.$disconnect();
        }
        catch {
            throw new Error('Cannot close the PostgreSQL connection.');
        }
    }
    async checkConnection() {
        try {
            await this.$queryRaw `SELECT 1`;
        }
        catch {
            throw new Error('PostgreSQL connection check failed. Check the database and DATABASE_URL.');
        }
    }
};
PrismaService = __decorate([
    Injectable(),
    __param(0, Inject(databaseConfig.KEY)),
    __param(1, Inject(childDataConfig.KEY)),
    __metadata("design:paramtypes", [void 0, void 0])
], PrismaService);
export { PrismaService };
//# sourceMappingURL=prisma.service.js.map