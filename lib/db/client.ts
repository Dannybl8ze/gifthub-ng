// Server only. One small PostgreSQL pool, pointed at either:
//
//   DSQL_ENDPOINT  — Amazon Aurora DSQL. There is no database password: each new
//                    connection signs a short-lived token with AWS credentials, taken from
//                    DSQL_ROLE_ARN (Vercel OIDC, no stored keys), or DSQL_ACCESS_KEY_ID +
//                    DSQL_SECRET_ACCESS_KEY, or (on a developer machine) the AWS default chain.
//   DATABASE_URL   — any ordinary PostgreSQL: Supabase in production, or a local one for testing.
//
// If both are set, DSQL_ENDPOINT wins. With neither set the shop runs without a database
// (see dbConfigured()).

import { Pool, type PoolConfig, type QueryResultRow } from "pg";
import { DsqlSigner } from "@aws-sdk/dsql-signer";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";
import { SUPABASE_ROOT_CA } from "./supabase-ca";

const DEFAULT_APP_ROLE = "gifthub_app";

function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

export function dbConfigured(): boolean {
  return Boolean(env("DSQL_ENDPOINT") || env("DATABASE_URL"));
}

function dsqlCredentials() {
  const roleArn = env("DSQL_ROLE_ARN");
  if (roleArn) return awsCredentialsProvider({ roleArn });
  const accessKeyId = env("DSQL_ACCESS_KEY_ID");
  const secretAccessKey = env("DSQL_SECRET_ACCESS_KEY");
  if (accessKeyId && secretAccessKey) return { accessKeyId, secretAccessKey, sessionToken: env("DSQL_SESSION_TOKEN") };
  return undefined;
}

function urlConfig(connectionString: string): PoolConfig {
  const url = new URL(connectionString);
  if (!/\.supabase\.(com|co)$/.test(url.hostname)) return { connectionString };

  // Always encrypt and verify Supabase connections. SSL options inside the string would
  // override ours, so drop them.
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith("ssl") || key === "uselibpqcompat") url.searchParams.delete(key);
  }
  return { connectionString: url.toString(), ssl: { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true } };
}

function poolConfig(): PoolConfig {
  const shared: PoolConfig = {
    max: Number(env("DB_POOL_MAX") ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    // Aurora DSQL closes connections after an hour; retire ours before that.
    maxLifetimeSeconds: 50 * 60,
  };

  const endpoint = env("DSQL_ENDPOINT");
  if (!endpoint) return { ...shared, ...urlConfig(env("DATABASE_URL") ?? "") };

  const user = env("DSQL_USER") ?? DEFAULT_APP_ROLE;
  const signer = new DsqlSigner({
    hostname: endpoint,
    region: env("DSQL_REGION") ?? endpoint.match(/\.dsql\.([a-z0-9-]+)\.on\.aws$/)?.[1],
    credentials: dsqlCredentials(),
  });
  return {
    ...shared,
    host: endpoint,
    port: 5432,
    database: "postgres",
    user,
    ssl: { rejectUnauthorized: true },
    password: () => (user === "admin" ? signer.getDbConnectAdminAuthToken() : signer.getDbConnectAuthToken()),
  };
}

// Reuse the pool across requests on a warm instance (and across hot reloads in development).
const holder = globalThis as unknown as { giftHubPool?: Pool };

function pool(): Pool {
  if (!holder.giftHubPool) {
    const p = new Pool(poolConfig());
    // An idle connection dropping must not crash the process; the next query opens a new one.
    p.on("error", (err) => console.error(`[db] idle connection error: ${err.message}`));
    holder.giftHubPool = p;
  }
  return holder.giftHubPool;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  // Aurora DSQL uses optimistic concurrency: a clashing write fails with 40001 and is safe to retry.
  for (let attempt = 1; ; attempt++) {
    try {
      return await pool().query<Row>(text, params);
    } catch (err) {
      if ((err as { code?: string }).code !== "40001" || attempt >= 3) throw err;
    }
  }
}

/** One log line with the reason. Never log query parameters: they hold customer details. */
export function logDbError(where: string, err: unknown): void {
  const e = err as { code?: string; name?: string; message?: string };
  console.error(`[db] ${where} failed (${e.code ?? e.name ?? "error"}): ${(e.message ?? "").slice(0, 200)}`);
}
