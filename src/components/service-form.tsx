"use client";

import { useActionState } from "react";
import { centsToInput } from "@/domain/money";
import { initialFormState } from "@/lib/form";
import { saveService } from "@/server/actions/services";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";

export type ServiceFormService = { id: string; name: string; unit: string; defaultPriceCents: number };

export function ServiceForm({ service }: { service?: ServiceFormService }) {
  const [state, action] = useActionState(saveService, initialFormState);
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">{service ? "Editar serviço" : "Novo serviço"}</h2>
      <form action={action} className="mt-4 space-y-4" noValidate>
        {service ? <input type="hidden" name="id" value={service.id} /> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        {state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <TextField label="Nome do serviço" name="name" required defaultValue={v?.name ?? service?.name} error={errors.name} />
          <TextField
            label="Unidade"
            name="unit"
            required
            defaultValue={v?.unit ?? service?.unit}
            error={errors.unit}
            hint="Ex.: un, ponto, metro, hora"
          />
          <TextField
            label="Preço padrão (R$)"
            name="defaultPrice"
            inputMode="decimal"
            required
            defaultValue={v?.defaultPrice ?? (service ? centsToInput(service.defaultPriceCents) : undefined)}
            error={errors.defaultPrice}
            hint="Ex.: 85,00"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <SubmitButton>{service ? "Salvar alterações" : "Adicionar serviço"}</SubmitButton>
          {service ? (
            <ButtonLink href="/painel/catalogo" variant="ghost">
              Cancelar
            </ButtonLink>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
