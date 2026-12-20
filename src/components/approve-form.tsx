"use client";

import { useActionState } from "react";
import { initialFormState, type FormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { TextField } from "@/components/ui/fields";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function ApproveForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="space-y-4">
      {state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <TextField
        label="Seu nome"
        name="name"
        autoComplete="name"
        defaultValue={state.values?.name ?? ""}
        error={state.fieldErrors?.name}
      />
      <SubmitButton pendingText="Aprovando…" className="w-full">
        Aprovar orçamento
      </SubmitButton>
      <p className="text-xs text-slate-600">Ao aprovar, você confirma os itens e valores acima.</p>
    </form>
  );
}
