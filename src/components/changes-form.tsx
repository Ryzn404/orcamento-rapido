"use client";

import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { TextareaField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

/** "Pedir ajuste": closed until the client asks for it, open when the request is refused, to show why. */
export function ChangesForm({ action }: { action: FormAction }) {
  const [state, formAction] = useFormAction(action);
  return (
    <details open={Boolean(state.message || state.fieldErrors)} className="group rounded-xl bg-white ring-1 ring-slate-200">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
        Pedir ajuste
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 text-slate-500 transition-transform group-open:rotate-180">
          <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <StateForm state={state} action={formAction} className="space-y-4 px-5 pb-5">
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
    </details>
  );
}
