import { describe, expect, it } from 'vitest';

import { EnvValidationError, loadEnv, MIN_SECRET_LENGTH } from './env.js';

// Test values only. They are long enough to pass, and easy to spot in a message.
const VALID = {
  NODE_ENV: 'test',
  PORT: '4100',
  DATABASE_URL: 'postgresql://gapwise_app:test-app-password@localhost:5432/gapwise',
  MIGRATION_DATABASE_URL: 'postgresql://gapwise_owner:test-owner-password@localhost:5432/gapwise',
  CORS_ORIGINS: 'http://localhost:5173, https://app.example.test',
  SESSION_SECRET: 'test-session-secret-0123456789abcdef',
  MATCHER_URL: 'http://localhost:8000',
  MATCHER_SHARED_SECRET: 'test-matcher-secret-0123456789abcdef',
  MATCHER_TIMEOUT_MS: '2500',
} as const;

const REQUIRED = [
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'CORS_ORIGINS',
  'SESSION_SECRET',
  'MATCHER_URL',
  'MATCHER_SHARED_SECRET',
] as const;

/** Calls loadEnv and returns the EnvValidationError it throws. */
function loadEnvError(source: Record<string, string | undefined>): EnvValidationError {
  try {
    loadEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error('expected loadEnv to throw');
}

function without(name: string): Record<string, string | undefined> {
  return { ...VALID, [name]: undefined };
}

describe('loadEnv', () => {
  it('returns the typed configuration for valid input', () => {
    expect(loadEnv(VALID)).toEqual({
      NODE_ENV: 'test',
      PORT: 4100,
      DATABASE_URL: VALID.DATABASE_URL,
      MIGRATION_DATABASE_URL: VALID.MIGRATION_DATABASE_URL,
      CORS_ORIGINS: ['http://localhost:5173', 'https://app.example.test'],
      SESSION_SECRET: VALID.SESSION_SECRET,
      MATCHER_URL: VALID.MATCHER_URL,
      MATCHER_SHARED_SECRET: VALID.MATCHER_SHARED_SECRET,
      MATCHER_TIMEOUT_MS: 2500,
    });
  });

  it('applies the defaults of the optional variables', () => {
    const env = loadEnv({
      ...VALID,
      NODE_ENV: undefined,
      PORT: undefined,
      MATCHER_TIMEOUT_MS: undefined,
    });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.MATCHER_TIMEOUT_MS).toBe(5000);
  });

  it('ignores variables it does not know', () => {
    expect(() => loadEnv({ ...VALID, PATH: '/usr/bin', HOME: '/home/test' })).not.toThrow();
  });

  it.each(REQUIRED)('refuses a missing %s', (name) => {
    const error = loadEnvError(without(name));
    expect(error.problems).toEqual([{ variable: name, problem: 'is missing (required)' }]);
    expect(error.message).toContain(`${name}: is missing (required)`);
  });

  it.each(REQUIRED)('treats an empty %s as missing', (name) => {
    const error = loadEnvError({ ...VALID, [name]: '  ' });
    expect(error.problems).toEqual([{ variable: name, problem: 'is missing (required)' }]);
  });

  it('lists every missing variable in one error', () => {
    const error = loadEnvError({});
    expect(error.problems.map((p) => p.variable)).toEqual([...REQUIRED]);
    expect(error.message).toMatch(/^Invalid API environment/);
  });

  it.each([
    ['DATABASE_URL', 'not-a-url'],
    ['DATABASE_URL', 'mysql://gapwise_app:pw@localhost/gapwise'],
    ['MIGRATION_DATABASE_URL', 'localhost:5432/gapwise'],
    ['MATCHER_URL', 'not a url'],
    ['MATCHER_URL', 'ftp://localhost:8000'],
  ])('refuses an invalid URL in %s (%s)', (name, value) => {
    const error = loadEnvError({ ...VALID, [name]: value });
    expect(error.problems).toHaveLength(1);
    expect(error.problems[0]?.variable).toBe(name);
    expect(error.problems[0]?.problem).toMatch(/must be an? .*URL/);
  });

  it.each(['SESSION_SECRET', 'MATCHER_SHARED_SECRET'])('refuses a too short %s', (name) => {
    const error = loadEnvError({ ...VALID, [name]: 'x'.repeat(MIN_SECRET_LENGTH - 1) });
    expect(error.problems).toEqual([
      { variable: name, problem: `must be at least ${MIN_SECRET_LENGTH} characters long` },
    ]);
  });

  it('accepts a secret of exactly the minimum length', () => {
    expect(() =>
      loadEnv({ ...VALID, SESSION_SECRET: 'x'.repeat(MIN_SECRET_LENGTH) }),
    ).not.toThrow();
  });

  it.each(['*', 'http://localhost:5173/', 'http://localhost:5173/app', 'localhost:5173', ','])(
    'refuses CORS_ORIGINS = %j',
    (value) => {
      const error = loadEnvError({ ...VALID, CORS_ORIGINS: value });
      expect(error.problems.map((p) => p.variable)).toEqual(['CORS_ORIGINS']);
    },
  );

  it.each([
    ['NODE_ENV', 'staging'],
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['PORT', '40.5'],
    ['MATCHER_TIMEOUT_MS', '-1'],
    ['MATCHER_TIMEOUT_MS', 'soon'],
  ])('refuses %s = %j', (name, value) => {
    const error = loadEnvError({ ...VALID, [name]: value });
    expect(error.problems.map((p) => p.variable)).toEqual([name]);
  });

  it('refuses the same database user for the API and the migrations', () => {
    const error = loadEnvError({
      ...VALID,
      DATABASE_URL: 'postgresql://gapwise_owner:test-owner-password@localhost:5432/gapwise',
    });
    expect(error.problems.map((p) => p.variable)).toEqual(['DATABASE_URL']);
  });

  it('names the variables but never prints their values', () => {
    const shortSessionSecret = 'session-secret-value-xyz';
    const shortMatcherSecret = 'matcher-secret-value-xyz';
    const badDatabaseUrl = 'postgresql//gapwise_app:database-password-xyz@localhost';
    const error = loadEnvError({
      ...VALID,
      SESSION_SECRET: shortSessionSecret,
      MATCHER_SHARED_SECRET: shortMatcherSecret,
      DATABASE_URL: badDatabaseUrl,
      MATCHER_URL: undefined,
    });

    for (const name of ['SESSION_SECRET', 'MATCHER_SHARED_SECRET', 'DATABASE_URL', 'MATCHER_URL']) {
      expect(error.message).toContain(name);
    }
    for (const value of [
      shortSessionSecret,
      shortMatcherSecret,
      badDatabaseUrl,
      'database-password-xyz',
    ]) {
      expect(error.message).not.toContain(value);
      expect(JSON.stringify(error.problems)).not.toContain(value);
    }
  });
});
