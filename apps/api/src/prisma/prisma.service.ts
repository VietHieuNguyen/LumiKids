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

// Reuse the adapter's pool and lifecycle. Only for standalone, parameterized
// statements outside interactive transactions, never for encrypted child fields.
class SharedPg extends PrismaPg {
  private pool?: ReturnType<Awaited<ReturnType<PrismaPg['connect']>>['underlyingDriver']>;
  private readonly names = createStatementNameGenerator();
  private readonly statements = new WeakMap<TemplateStringsArray, { name: string; text: string }>();

  override async connect(): ReturnType<PrismaPg['connect']> {
    const adapter = await super.connect();
    const pool = adapter.underlyingDriver();
    try {
      // Reserve a small floor within the existing cap, also during a slot switch.
      const count = pool.options.min ?? 0;
      await Promise.all(Array.from({ length: count }, () => pool.query('SELECT 1')));
      this.pool = pool;
    } catch (error) {
      await adapter.dispose();
      throw error;
    }
    return adapter;
  }

  async rows<T extends object>(parts: TemplateStringsArray, ...values: (string | number | null)[]): Promise<T[]> {
    if (!this.pool) throw new Error('PostgreSQL pool not initialized');
    let statement = this.statements.get(parts);
    if (!statement) {
      const text = parts.reduce((sql, part, i) => sql + '$' + i + part);
      const name = this.names({ sql: text });
      statement = { text, name: name && 'direct_' + name };
      this.statements.set(parts, statement);
    }
    const result = await this.pool.query({ ...statement, values });
    return result.rows as T[];
  }
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  declare readonly rows: SharedPg['rows'];

  constructor(
    @Inject(databaseConfig.KEY) config: ConfigType<typeof databaseConfig>,
    @Inject(childDataConfig.KEY) childData: ConfigType<typeof childDataConfig>,
  ) {
    const adapter = new SharedPg(
      {
        connectionString: config.url,
        ...(config.poolMax === undefined ? {} : { max: config.poolMax }),
        min: process.env.NODE_ENV === 'production' ? Math.min(4, config.poolMax ?? 10) : 0,
        // Store instants consistently even when PostgreSQL inherits a local server timezone.
        // Calendar projections (school days, usage) explicitly select Asia/Ho_Chi_Minh.
        options: '-c timezone=UTC',
        connectionTimeoutMillis: 5000,
      },
      { statementNameGenerator: createStatementNameGenerator() },
    );
    super({
      adapter,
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
      rows: adapter.rows.bind(adapter),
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
