"use client";

import { useLayoutEffect } from "react";

let account: string | undefined;

/**
 * Next keeps the last pages in memory, with what was typed on them. When the session ends and someone
 * else signs in, the tab loads again, so nothing of the first account is left for the second.
 */
export function OneAccountPerTab({ id }: { id: string }) {
  useLayoutEffect(() => {
    if (account && account !== id) window.location.reload();
    account = id;
  }, [id]);
  return null;
}
