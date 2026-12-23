"use client";

import { useFormAction } from "@/lib/use-form-action";
import { saveClient } from "@/server/actions/clients";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

export type ClientFormClient = { id: string; name: string; whatsapp: string; email: string };

export function ClientForm({ client }: { client?: ClientFormClient }) {
  const [state, action] = useFormAction(saveClient);
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">{client ? "Editar cliente" : "Novo cliente"}</h2>
      <StateForm state={state} action={action} className="mt-4 space-y-4">
        {client ? <input type="hidden" name="id" value={client.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Nome"
            name="name"
            required
            autoComplete="off"
            autoFocus={Boolean(client)} // "Editar" was pressed in the list below
            defaultValue={v?.name ?? client?.name}
            error={errors.name}
          />
          <TextField
            label="WhatsApp"
            name="whatsapp"
            type="tel"
            autoComplete="off"
            defaultValue={v?.whatsapp ?? client?.whatsapp}
            error={errors.whatsapp}
            hint="DDD + número"
          />
          <TextField
            label="E-mail (opcional)"
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={v?.email ?? client?.email}
            error={errors.email}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <SubmitButton>{client ? "Salvar alterações" : "Adicionar cliente"}</SubmitButton>
          {client ? (
            <ButtonLink href="/painel/clientes" variant="ghost">
              Cancelar
            </ButtonLink>
          ) : null}
        </div>
      </StateForm>
    </Card>
  );
}
