import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuoteActions } from "@/components/quote-actions";
import { QuoteNotice } from "@/components/quote-notice";
import { QuoteSummary } from "@/components/quote-summary";
import { QuoteTimeline } from "@/components/quote-timeline";
import { StatusBadge } from "@/components/status-badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { getAppUrl } from "@/lib/app-url";
import { deleteDraftAction, markPaidAction, sendQuoteAction } from "@/server/actions/quotes";
import { buildQuoteView, quoteActionsView } from "@/server/quote-view";
import { getQuoteForOwner } from "@/server/repositories/quotes";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Orçamento" };

async function QuoteDetail({ params }: Pick<PageProps<"/painel/orcamentos/[id]">, "params">) {
  const user = await requireUser();
  const { id } = await params;
  const [quote, appUrl] = await Promise.all([getQuoteForOwner(getDb(), user.id, id), getAppUrl()]);
  if (!quote) notFound();
  const view = buildQuoteView(quote, new Date(), appUrl);

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            Orçamento {view.numberLabel}
            <StatusBadge status={view.status} />
          </span>
        }
        description={`Para ${view.client.name}${view.client.whatsappLabel ? ` · ${view.client.whatsappLabel}` : ""}`}
        actions={
          <ButtonLink href="/painel" variant="ghost">
            ← Orçamentos
          </ButtonLink>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-6">
          <QuoteNotice view={view} />
          <Card className="space-y-4 p-5">
            <h2 className="text-base font-semibold text-slate-900">Ações</h2>
            <QuoteActions
              view={quoteActionsView(view)}
              action={
                view.status === "approved" || view.status === "paid"
                  ? markPaidAction.bind(null, id)
                  : sendQuoteAction.bind(null, id, view.version)
              }
              deleteDraft={deleteDraftAction.bind(null, id)}
            />
            {view.status !== "draft" ? (
              <div>
                <p className="text-sm font-medium text-slate-700">Link público</p>
                <p className="mt-1 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm text-slate-800 ring-1 ring-inset ring-slate-200">
                  {view.publicUrl}
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">Rascunho: o link para o cliente só abre depois de “Enviar ao cliente”.</p>
            )}
          </Card>
          <QuoteSummary view={view} />
        </div>
        <QuoteTimeline view={view} />
      </div>
    </>
  );
}

export default function QuoteDetailPage({ params }: PageProps<"/painel/orcamentos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QuoteDetail params={params} />
    </Suspense>
  );
}
