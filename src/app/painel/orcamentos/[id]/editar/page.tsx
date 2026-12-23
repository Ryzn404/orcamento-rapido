import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { QuoteForm, type QuoteFormInitial } from "@/components/quote-form";
import { PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { centsToInput, formatPercent, formatQuantity } from "@/domain/money";
import { getAppUrl } from "@/lib/app-url";
import { saveQuote } from "@/server/actions/quotes";
import { buildQuoteView } from "@/server/quote-view";
import { listClients } from "@/server/repositories/clients";
import { getQuoteForOwner } from "@/server/repositories/quotes";
import { listServices } from "@/server/repositories/services";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Editar orçamento" };

async function EditQuote({ params }: Pick<PageProps<"/painel/orcamentos/[id]/editar">, "params">) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();
  const [quote, clients, services, appUrl] = await Promise.all([
    getQuoteForOwner(db, user.id, id),
    listClients(db, user.id),
    listServices(db, user.id),
    getAppUrl(),
  ]);
  if (!quote) notFound();
  const view = buildQuoteView(quote, new Date(), appUrl);
  if (!view.canEdit) redirect(`/painel/orcamentos/${id}`);

  const discountValue =
    quote.discountType === "percent"
      ? formatPercent(quote.discountValue).replace("%", "")
      : quote.discountType === "amount"
        ? centsToInput(quote.discountValue)
        : "";
  const initial: QuoteFormInitial = {
    clientId: quote.clientId,
    items: quote.items.map((item) => ({
      serviceId: item.serviceId,
      description: item.description,
      unit: item.unit,
      quantity: formatQuantity(item.quantityMilli),
      unitPrice: centsToInput(item.unitPriceCents),
    })),
    discountType: quote.discountType ?? "none",
    discountValue,
    validityDays: String(quote.validityDays),
    depositPercent: String(quote.depositPercent),
    terms: quote.terms,
  };
  const alreadySent = view.status !== "draft";

  return (
    <>
      <PageHeader title={`Editar orçamento ${view.numberLabel}`} />
      <QuoteForm
        key={`${user.id}/${id}`}
        draftKey={`${user.id}/${id}`}
        clients={clients.map((c) => ({ id: c.id, name: c.name }))}
        services={services.map((s) => ({ id: s.id, name: s.name, unit: s.unit, defaultPriceCents: s.defaultPriceCents }))}
        action={saveQuote.bind(null, id)}
        initial={initial}
        version={view.version}
        cancelHref={`/painel/orcamentos/${id}`}
        notice={
          alreadySent
            ? "Este orçamento já foi enviado. Ao salvar, o link que o cliente já tem passa a mostrar as alterações, com uma nova validade."
            : undefined
        }
      />
    </>
  );
}

export default function EditQuotePage({ params }: PageProps<"/painel/orcamentos/[id]/editar">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditQuote params={params} />
    </Suspense>
  );
}
