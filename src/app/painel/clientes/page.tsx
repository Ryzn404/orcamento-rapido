import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientForm } from "@/components/client-form";
import { DeleteForm } from "@/components/delete-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { formatPhone } from "@/domain/phone";
import { removeClient } from "@/server/actions/clients";
import { listClients } from "@/server/repositories/clients";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Clientes" };

async function ClientsContent({ searchParams }: Pick<PageProps<"/painel/clientes">, "searchParams">) {
  const user = await requireUser();
  const [clients, params] = await Promise.all([listClients(getDb(), user.id), searchParams]);
  const editId = typeof params.editar === "string" ? params.editar : null;
  const editing = clients.find((client) => client.id === editId);
  return (
    <>
      <PageHeader title="Clientes" description="Para quem você envia orçamentos." />
      <div className="space-y-6">
        <ClientForm
          key={editing?.id ?? "new"}
          client={
            editing
              ? {
                  id: editing.id,
                  name: editing.name,
                  whatsapp: editing.whatsapp ? formatPhone(editing.whatsapp) : "",
                  email: editing.email ?? "",
                }
              : undefined
          }
        />
        {clients.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-medium text-slate-900">Nenhum cliente cadastrado ainda.</p>
            <p className="mt-1 text-sm text-slate-600">Cadastre acima o primeiro cliente.</p>
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-slate-200 md:grid md:grid-cols-[minmax(0,1.4fr)_10rem_minmax(0,1.2fr)_auto_auto] md:gap-x-4">
              <li
                aria-hidden
                className="col-span-full hidden grid-cols-subgrid px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid"
              >
                <span>Nome</span>
                <span>WhatsApp</span>
                <span>E-mail</span>
              </li>
              {clients.map((client) => (
                <li
                  key={client.id}
                  className="col-span-full flex flex-col gap-3 px-5 py-4 md:grid md:grid-cols-subgrid md:items-center"
                >
                  <span className="wrap-anywhere font-medium text-slate-900">{client.name}</span>
                  <span className="text-sm text-slate-600">{client.whatsapp ? formatPhone(client.whatsapp) : "—"}</span>
                  <span className="break-all text-sm text-slate-600">{client.email ?? "—"}</span>
                  <div className="flex flex-wrap items-center gap-2 md:contents">
                    <ButtonLink
                      href={`/painel/clientes?editar=${client.id}`}
                      variant="secondary"
                      aria-label={`Editar ${client.name}`}
                    >
                      Editar
                    </ButtonLink>
                    <DeleteForm action={removeClient} id={client.id} itemName={client.name} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

export default function ClientsPage({ searchParams }: PageProps<"/painel/clientes">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientsContent searchParams={searchParams} />
    </Suspense>
  );
}
