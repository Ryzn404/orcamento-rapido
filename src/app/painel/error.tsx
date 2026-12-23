"use client";

import { ErrorMessage } from "@/components/error-message";

/** Keeps the header of the panel, so the other pages are one click away. */
export default function PanelError({ retry }: { retry: () => void }) {
  return <ErrorMessage retry={retry} />;
}
