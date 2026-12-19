import { Inject, Injectable } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import childDataConfig from '../common/config/child-data.config.js';
import { openText, sealText } from '../common/crypto/child-data-cipher.js';
import databaseConfig from '../common/config/database.config.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { createStatementNameGenerator } from './statement-names.js';

const CHILD_PERSONAL_FIELDS = ['fullName', 'dob'] as const;

/** Seals child name and date of birth before they are written (create, update and upsert payloads). */
function sealChildFields(key: Buffer, data: unknown): unknown {
  if (Array.isArray(data))
    return data.map((item) => sealChildFields(key, item));
  if (!data || typeof data !== 'object') return data;
  const row: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const field of CHILD_PERSONAL_FIELDS) {
    const value = row[field];
    if (typeof value === 'string') row[field] = sealText(key, value);
    else if (value && typeof value === 'object' && 'set' in value && typeof value.set === 'string')
      row[field] = { ...value, set: sealText(key, value.set) };
  }
  return row;
}

function sealChildArgs(
  key: Buffer,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...args };
  if ('data' in next) next.data = sealChildFields(key, next.data);
  if ('create' in next) next.create = sealChildFields(key, next.create);
  if ('update' in next) next.update = sealChildFields(key, next.update);
  return next;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(
    @Inject(databaseConfig.KEY) config: ConfigType<typeof databaseConfig>,
    @Inject(childDataConfig.KEY) childData: ConfigType<typeof childDataConfig>,
  ) {
    super({
      adapter: new PrismaPg(
        {
          connectionString: config.url,
          ...(config.poolMax === undefined ? {} : { max: config.poolMax }),
          // Store instants consistently even when PostgreSQL inherits a local server timezone.
          // Calendar projections (school days, usage) explicitly select Asia/Ho_Chi_Minh.
          options: '-c timezone=UTC',
          connectionTimeoutMillis: 5000,
        },
        { statementNameGenerator: createStatementNameGenerator() },
      ),
      errorFormat: 'minimal',
      log: [],
    });
    // Child name and date of birth are encrypted at rest (AES-256-GCM, key from CHILD_DATA_KEY).
    // Writes seal them; reads open them, so repositories keep working with plain strings.
    const key = childData.key;
    const extended = this.$extends({
      query: {
        child: {
          create: ({ args, query }) => query(sealChildArgs(key, args) as never),
          createManyAndReturn: ({ args, query }) =>
            query(sealChildArgs(key, args) as never),
          createMany: ({ args, query }) =>
            query(sealChildArgs(key, args) as never),
          update: ({ args, query }) => query(sealChildArgs(key, args) as never),
          updateManyAndReturn: ({ args, query }) =>
            query(sealChildArgs(key, args) as never),
          updateMany: ({ args, query }) =>
            query(sealChildArgs(key, args) as never),
          upsert: ({ args, query }) => query(sealChildArgs(key, args) as never),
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
    // Nest calls the lifecycle hooks on the object this constructor returns; carry them over.
    Object.assign(extended, {
      onModuleInit: this.onModuleInit.bind(extended),
      onModuleDestroy: this.onModuleDestroy.bind(extended),
      checkConnection: this.checkConnection.bind(extended),
    });
    return extended as unknown as this;
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      // The pg adapter creates its pool lazily; verify a real query at startup.
      await this.checkConnection();
    } catch {
      throw new Error(
        'Cannot connect to PostgreSQL. Check the database and DATABASE_URL.',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.$disconnect();
    } catch {
      throw new Error('Cannot close the PostgreSQL connection.');
    }
  }

  async checkConnection(): Promise<void> {
    try {
      await this.$queryRaw`SELECT 1`;
    } catch {
      throw new Error(
        'PostgreSQL connection check failed. Check the database and DATABASE_URL.',
      );
    }
  }
}
