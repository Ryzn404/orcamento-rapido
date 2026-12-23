"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Where the client answers the quote. The answer replaces the form that had the focus, so the result
 * takes it: it is read aloud and, on a phone, the Pix of the deposit comes into view.
 */
export function AnswerSection({ open, children }: { open: boolean; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const wasOpen = useRef(open);

  useEffect(() => {
    if (wasOpen.current && !open) {
      section.current?.focus({ preventScroll: true });
      section.current?.scrollIntoView?.({ block: "start" });
    }
    wasOpen.current = open;
  }, [open]);

  return (
    <section ref={section} tabIndex={-1} aria-label="Resposta ao orçamento" className="scroll-my-4 space-y-4 rounded-xl">
      {children}
    </section>
  );
}
