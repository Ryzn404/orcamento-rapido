"use client";

import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { TextField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

export function ApproveForm({ action }: { action: FormAction }) {
  const [state, formAction] = useFormAction(action);
  return (
    <StateForm state={state} action={formAction} className="space-y-4">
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
    </StateForm>
  );
}
