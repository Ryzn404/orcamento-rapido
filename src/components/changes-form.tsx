"use client";

import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { TextareaField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

export function ChangesForm({ action }: { action: FormAction }) {
  const [state, formAction] = useFormAction(action);
  return (
    <StateForm state={state} action={formAction} className="space-y-4">
      <TextareaField
        label="O que você quer ajustar?"
        name="message"
        rows={4}
        defaultValue={state.values?.message ?? ""}
        error={state.fieldErrors?.message}
      />
      <SubmitButton variant="secondary" pendingText="Enviando…" className="w-full">
        Enviar pedido de ajuste
      </SubmitButton>
    </StateForm>
  );
}
