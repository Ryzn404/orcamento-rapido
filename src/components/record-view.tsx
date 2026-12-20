"use client";

import { useEffect } from "react";
import { recordQuoteView } from "@/server/actions/public-quote";

/**
 * Records the first client view from the browser. Done in an effect, never during the server
 * render, because WhatsApp link previews fetch the URL without a person looking at it.
 */
export function RecordView({ token }: { token: string }) {
  useEffect(() => {
    recordQuoteView(token).catch(() => {});
  }, [token]);
  return null;
}
