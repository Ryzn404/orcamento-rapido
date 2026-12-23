"use client";

import { useActionState } from "react";
import { initialFormState, type FormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { TextareaField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function ChangesForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initialFormState);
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
