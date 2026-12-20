import { headers } from "next/headers";

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

function firstOf(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first ? first : null;
}

/** Base URL used in public links: APP_URL when set, otherwise the request's own host. */
export function appUrlFrom(configured: string | undefined, requestHeaders: Headers): string {
  const fromEnv = configured?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  const host = firstOf(requestHeaders.get("x-forwarded-host")) ?? firstOf(requestHeaders.get("host")) ?? "localhost:3000";
  const protocol = firstOf(requestHeaders.get("x-forwarded-proto")) ?? (LOCAL_HOST.test(host) ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function getAppUrl(): Promise<string> {
  return appUrlFrom(process.env.APP_URL, await headers());
}
