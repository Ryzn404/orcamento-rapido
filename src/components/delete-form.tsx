"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FormState } from "@/lib/form";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * "Excluir" button that asks for confirmation before submitting the delete action. The question takes
 * a row of its own in the parent (flex-wrap or grid), so nothing moves under the pointer.
 */
export function DeleteForm({ action, id, itemName }: { action: FormAction; id: string; itemName: string }) {
  const [state, formAction] = useFormAction(action);
  const [confirming, setConfirming] = useState(false);
  const [dismissed, setDismissed] = useState<FormState | null>(null);
  const question = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  // Next keeps a visited page mounted: leaving it closes the question and drops the old error.
  useLayoutEffect(
    () => () => {
      setConfirming(false);
      setDismissed(state);
    },
    [state],
  );

  /** The focused button is disabled or goes away, so the focus moves along. */
  function ask(next: boolean) {
    flushSync(() => setConfirming(next));
    const target = next ? question.current : opener.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "nearest" });
  }

  return (
    <>
      <Button
        ref={opener}
        variant="danger"
        disabled={confirming}
        onClick={() => ask(true)}
        aria-label={`Excluir ${itemName}`}
      >
        Excluir
      </Button>
      {confirming ? (
        <form
          ref={question}
          tabIndex={-1}
          action={formAction}
          className="col-span-full flex basis-full scroll-my-4 flex-wrap items-center gap-2 justify-self-end"
          role="group"
          aria-label={`Confirmar exclusão de ${itemName}`}
          onClickCapture={(event) => {
            // The second click of a double click on "Excluir", if the page scrolled in between.
            if (event.detail > 1) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          <input type="hidden" name="id" value={id} />
          <span className="wrap-anywhere text-sm text-slate-700">Excluir “{itemName}”?</span>
          <SubmitButton variant="danger" pendingText="Excluindo…">
            Confirmar exclusão
          </SubmitButton>
          <Button variant="ghost" onClick={() => ask(false)}>
            Cancelar
          </Button>
        </form>
      ) : null}
      {state.message && state !== dismissed ? (
        <Alert tone="error" className="col-span-full basis-full">
          {state.message}
        </Alert>
      ) : null}
    </>
  );
}
