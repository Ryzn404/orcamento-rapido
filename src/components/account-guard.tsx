"use client";

import { useLayoutEffect } from "react";

let account: string | undefined;

/**
 * Next keeps the last pages in memory, with what was typed on them. When someone else signs in, here
 * or in another tab, this tab loads again: nothing of the first account is shown to the second, or
 * saved in it.
 */
export function AccountGuard({ id }: { id: string }) {
  useLayoutEffect(() => {
    if (account && account !== id) window.location.reload();
    account = id;

    const tabs = new BroadcastChannel("account");
    tabs.onmessage = (event) => {
      if (event.data !== id) window.location.reload();
    };
    tabs.postMessage(id);
    return () => tabs.close();
  }, [id]);
  return null;
}
