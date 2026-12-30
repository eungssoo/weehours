import { AsyncLocalStorage } from "node:async_hooks";

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ success?: boolean; meta?: Record<string, unknown> }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch(statements: D1PreparedStatementLike[]): Promise<unknown[]>;
}

export interface WeeHoursCloudflareEnv {
  WEEHOURS_DB?: D1DatabaseLike;
  GEMINI_API_KEY?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  CRON_SECRET?: string;
  ASSETS?: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> };
}

const envStorage = new AsyncLocalStorage<WeeHoursCloudflareEnv>();

export function runWithCloudflareEnv<T>(env: WeeHoursCloudflareEnv, fn: () => Promise<T>): Promise<T> {
  return envStorage.run(env, fn);
}

export function getCloudflareEnv(): WeeHoursCloudflareEnv {
  return envStorage.getStore() || {};
}

export function getEnvSecret(
  key: "GEMINI_API_KEY" | "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "CRON_SECRET"
): string {
  const cfVal = getCloudflareEnv()[key];
  if (cfVal && cfVal.trim()) return cfVal.trim();
  const procVal = typeof process !== "undefined" ? process.env?.[key] : undefined;
  return procVal ? procVal.trim() : "";
}

export function getGeminiApiKey(): string {
  return getEnvSecret("GEMINI_API_KEY");
}
