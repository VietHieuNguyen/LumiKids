import { createStatementNameGenerator } from './statement-names.js';

describe('Prepared statement names', () => {
  it('reuses a name for the same SQL and parameter types', () => {
    const name = createStatementNameGenerator();
    expect(name({ sql: 'SELECT $1::int', argTypes: ['int'] })).toBe(
      name({ sql: 'SELECT $1::int', argTypes: ['int'] }),
    );
  });
  it('keeps different SQL and parameter types distinct', () => {
    const name = createStatementNameGenerator();
    const names = [
      name({ sql: 'SELECT $1', argTypes: ['int'] }),
      name({ sql: 'SELECT $1', argTypes: ['text'] }),
      name({ sql: 'SELECT $1::int', argTypes: ['int'] }),
    ];
    expect(new Set(names).size).toBe(3);
  });
  it('falls back to unnamed statements after 128 shapes and keeps earlier names', () => {
    const name = createStatementNameGenerator();
    for (let i = 0; i < 128; i++)
      expect(name({ sql: 'SELECT ' + i })).not.toBe('');
    expect(name({ sql: 'SELECT 128' })).toBe('');
    expect(name({ sql: 'SELECT 129' })).toBe('');
    expect(name({ sql: 'SELECT 0' })).toBe('lumikids_1');
  });
  it('does not read or store argument values', () => {
    const query = {
      sql: 'SELECT $1::text',
      argTypes: ['text'],
      get args() {
        throw Error('Values must stay outside the naming function');
      },
    };
    expect(createStatementNameGenerator()(query)).toBe('lumikids_1');
  });
});
