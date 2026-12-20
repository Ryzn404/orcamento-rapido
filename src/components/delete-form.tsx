"use client";

import { useActionState, useState } from "react";
import { initialFormState, type FormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** "Excluir" button that asks for confirmation before submitting the delete action. */
export function DeleteForm({ action, id, itemName }: { action: Action; id: string; itemName: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [confirming, setConfirming] = useState(false);

  return (
    <div>
      {confirming ? (
        <form
          action={formAction}
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={`Confirmar exclusão de ${itemName}`}
        >
          <input type="hidden" name="id" value={id} />
          <span className="text-sm text-slate-700">Excluir “{itemName}”?</span>
          <SubmitButton variant="danger" pendingText="Excluindo…">
            Confirmar exclusão
          </SubmitButton>
          <Button variant="ghost" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <Button variant="danger" onClick={() => setConfirming(true)} aria-label={`Excluir ${itemName}`}>
          Excluir
        </Button>
      )}
      {state.message ? (
        <Alert tone="error" className="mt-2">
          {state.message}
        </Alert>
      ) : null}
    </div>
  );
}
