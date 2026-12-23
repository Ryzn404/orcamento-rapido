import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { getAuth } from "@/server/auth";

/**
 * "Sair" is a plain form post, not a Server Action: the browser loads a new page, so nothing of the
 * account stays in the tab (Next keeps the last pages in memory, with what was typed on them).
 */
export async function POST(request: Request) {
  // A post from another site comes without the cookie, and must not sign anyone out.
  if (getSessionCookie(request)) await getAuth().api.signOut({ headers: await headers() });
  return new Response(null, { status: 303, headers: { Location: "/entrar" } });
}
