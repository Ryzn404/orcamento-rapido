"use client";

import { useActionState } from "react";
import { initialFormState } from "@/lib/form";
import { saveClient } from "@/server/actions/clients";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";

export type ClientFormClient = { id: string; name: string; whatsapp: string; email: string };

export function ClientForm({ client }: { client?: ClientFormClient }) {
  const [state, action] = useActionState(saveClient, initialFormState);
  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">{client ? "Editar cliente" : "Novo cliente"}</h2>
      <form action={action} className="mt-4 space-y-4" noValidate>
        {client ? <input type="hidden" name="id" value={client.id} /> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        {state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Nome" name="name" required autoComplete="off" defaultValue={v?.name ?? client?.name} error={errors.name} />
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
      </form>
    </Card>
  );
}
