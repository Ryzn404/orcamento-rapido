"use client";

import { centsToInput } from "@/domain/money";
import { useFormAction } from "@/lib/use-form-action";
import { saveService } from "@/server/actions/services";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

export type ServiceFormService = { id: string; name: string; unit: string; defaultPriceCents: number };

export function ServiceForm({ service }: { service?: ServiceFormService }) {
  const [state, action] = useFormAction(saveService);
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">{service ? "Editar serviço" : "Novo serviço"}</h2>
      <StateForm state={state} action={action} className="mt-4 space-y-4">
        {service ? <input type="hidden" name="id" value={service.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <TextField
            label="Nome do serviço"
            name="name"
            required
            autoFocus={Boolean(service)} // "Editar" was pressed in the list below
            defaultValue={v?.name ?? service?.name}
            error={errors.name}
          />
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
      </StateForm>
    </Card>
  );
}
