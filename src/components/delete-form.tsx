"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { initialFormState, type FormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** "Excluir" button that asks for confirmation before submitting the delete action. */
export function DeleteForm({ action, id, itemName }: { action: Action; id: string; itemName: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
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

  /** The focused button is replaced, so the focus moves to what took its place. */
  function ask(next: boolean) {
    flushSync(() => setConfirming(next));
    (next ? question : opener).current?.focus();
  }

  return (
    <div>
      {confirming ? (
        <form
          ref={question}
          tabIndex={-1}
          action={formAction}
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={`Confirmar exclusão de ${itemName}`}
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
      ) : (
        <Button ref={opener} variant="danger" onClick={() => ask(true)} aria-label={`Excluir ${itemName}`}>
          Excluir
        </Button>
      )}
      {state.message && state !== dismissed ? (
        <Alert tone="error" className="mt-2">
          {state.message}
        </Alert>
      ) : null}
    </div>
  );
}
