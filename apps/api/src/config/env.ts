// Environment configuration of the API, validated with zod at startup (fail fast).
//
// GRC-8 calls `loadEnv()` once, before NestJS boots. If a variable is missing or
// invalid, `loadEnv` throws one error that names every bad variable, and the API
// does not start. Error messages never contain values, because some are secrets.
//
// Every variable is documented in apps/api/.env.example.
import { z } from 'zod';

/** Minimum length of SESSION_SECRET and MATCHER_SHARED_SECRET. */
export const MIN_SECRET_LENGTH = 32;

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a PostgreSQL URL (postgresql://user:password@host:port/database)',
});

const httpUrl = z.url({
  protocol: /^https?$/,
  error: 'must be an http:// or https:// URL',
});

const secret = z.string().min(MIN_SECRET_LENGTH, {
  error: `must be at least ${MIN_SECRET_LENGTH} characters long`,
});

/** True for an http(s) origin such as http://localhost:5173 (no path, no trailing slash). */
function isOrigin(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
}

const corsOrigins = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ''),
  )
  .refine((origins) => origins.length > 0 && origins.every(isOrigin), {
    error:
      'must be a comma-separated list of origins without a path or trailing slash, for example http://localhost:5173',
  });

/** Database user name of a connection URL, or undefined if the URL cannot be parsed. */
function databaseUser(value: string): string | undefined {
  return URL.canParse(value) ? decodeURIComponent(new URL(value).username) : undefined;
}

export const apiEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'], {
        error: 'must be one of development, test, production',
      })
      .default('development'),
    PORT: z.coerce
      .number({ error: 'must be a whole number from 1 to 65535' })
      .int({ error: 'must be a whole number from 1 to 65535' })
      .min(1, { error: 'must be a whole number from 1 to 65535' })
      .max(65535, { error: 'must be a whole number from 1 to 65535' })
      .default(4000),
    /** gapwise_app: the API's role at runtime, without superuser or BYPASSRLS. */
    DATABASE_URL: postgresUrl,
    /** gapwise_owner: migrations and seeds only. */
    MIGRATION_DATABASE_URL: postgresUrl,
    CORS_ORIGINS: corsOrigins,
    SESSION_SECRET: secret,
    MATCHER_URL: httpUrl,
    MATCHER_SHARED_SECRET: secret,
    MATCHER_TIMEOUT_MS: z.coerce
      .number({ error: 'must be a whole number of milliseconds from 100 to 60000' })
      .int({ error: 'must be a whole number of milliseconds from 100 to 60000' })
      .min(100, { error: 'must be a whole number of milliseconds from 100 to 60000' })
      .max(60_000, { error: 'must be a whole number of milliseconds from 100 to 60000' })
      .default(5000),
  })
  .superRefine((env, ctx) => {
    // The API must never run as the owner role: owners and BYPASSRLS roles skip RLS.
    const appUser = databaseUser(env.DATABASE_URL);
    if (appUser !== undefined && appUser === databaseUser(env.MIGRATION_DATABASE_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message:
          'must use a different database user than MIGRATION_DATABASE_URL (the API connects as gapwise_app, never as the owner)',
      });
    }
  });

/** The validated, typed configuration of the API. */
export type ApiEnv = z.infer<typeof apiEnvSchema>;

/** Names of every variable the API reads. */
export const API_ENV_VARIABLES = Object.keys(apiEnvSchema.shape) as (keyof ApiEnv)[];

/** One bad variable: its name and what is wrong, never its value. */
export interface EnvProblem {
  variable: string;
  problem: string;
}

/** Thrown by `loadEnv` when one or more variables are missing or invalid. */
export class EnvValidationError extends Error {
  override readonly name = 'EnvValidationError';

  constructor(readonly problems: readonly EnvProblem[]) {
    super(
      [
        'Invalid API environment. Fix these variables (see apps/api/.env.example):',
        ...problems.map(({ variable, problem }) => `  - ${variable}: ${problem}`),
      ].join('\n'),
    );
  }
}

/**
 * Validates the API's environment variables and returns the typed configuration.
 * An empty or blank value counts as missing.
 *
 * @throws EnvValidationError listing every missing or invalid variable by name.
 */
export function loadEnv(
  source: Readonly<Record<string, string | undefined>> = process.env,
): ApiEnv {
  const input: Record<string, string> = {};
  for (const variable of API_ENV_VARIABLES) {
    const value = source[variable];
    if (value !== undefined && value.trim() !== '') input[variable] = value;
  }

  const result = apiEnvSchema.safeParse(input);
  if (result.success) return result.data;

  // One line per variable, in schema order. Messages come from this file, so
  // they never include the value that was given.
  const problems = new Map<string, string>();
  for (const issue of result.error.issues) {
    const variable = String(issue.path[0] ?? '(unknown)');
    if (problems.has(variable)) continue;
    problems.set(variable, input[variable] === undefined ? 'is missing (required)' : issue.message);
  }
  const ordered = [...problems].sort(
    ([a], [b]) =>
      API_ENV_VARIABLES.indexOf(a as keyof ApiEnv) - API_ENV_VARIABLES.indexOf(b as keyof ApiEnv),
  );
  throw new EnvValidationError(ordered.map(([variable, problem]) => ({ variable, problem })));
}
