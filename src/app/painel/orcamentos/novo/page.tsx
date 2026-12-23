import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { QuoteForm } from "@/components/quote-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { saveQuote } from "@/server/actions/quotes";
import { listClients } from "@/server/repositories/clients";
import { getProfile } from "@/server/repositories/profiles";
import { listServices } from "@/server/repositories/services";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Novo orçamento" };

async function NewQuote() {
  const user = await requireUser();
  const db = getDb();
  const [profile, clients, services] = await Promise.all([
    getProfile(db, user.id),
    listClients(db, user.id),
    listServices(db, user.id),
  ]);
  if (!profile) redirect("/painel/perfil?boas-vindas=1");

  return (
    <>
      <PageHeader title="Novo orçamento" description="Monte os itens e veja o total conforme digita." />
      {clients.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-medium text-slate-900">Cadastre um cliente para criar o primeiro orçamento.</p>
          <p className="mt-1 text-sm text-slate-600">Todo orçamento é feito para um cliente.</p>
          <ButtonLink href="/painel/clientes" className="mt-4">
            Cadastrar cliente
          </ButtonLink>
        </Card>
      ) : (
        <QuoteForm
          key={user.id}
          draftKey={user.id}
          clients={clients.map((c) => ({ id: c.id, name: c.name }))}
          services={services.map((s) => ({ id: s.id, name: s.name, unit: s.unit, defaultPriceCents: s.defaultPriceCents }))}
          action={saveQuote.bind(null, null)}
          cancelHref="/painel"
        />
      )}
    </>
  );
}

export default function NewQuotePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewQuote />
    </Suspense>
  );
}
