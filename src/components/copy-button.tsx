"use client";

import { useEffect, useRef, useState } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";

/** Fallback for pages without Clipboard API access (e.g. plain http outside localhost). */
function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** Copies `text` to the clipboard and shows "Link copiado" for a few seconds. */
export function CopyButton({
  text,
  label = "Copiar link",
  copiedLabel = "Link copiado",
  variant = "secondary",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState(legacyCopy(text) ? "copied" : "failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 3000);
  }

  return (
    <>
      <Button variant={variant} onClick={copy}>
        {state === "copied" ? `✓ ${copiedLabel}` : label}
      </Button>
      <span role="status" className="sr-only">
        {state === "copied" ? copiedLabel : state === "failed" ? "Não foi possível copiar. Copie o link manualmente." : ""}
      </span>
      {state === "failed" ? <span className="text-sm text-rose-700">Não foi possível copiar. Selecione o link e copie.</span> : null}
    </>
  );
}
