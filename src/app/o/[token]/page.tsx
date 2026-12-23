import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicQuoteStatus } from "@/components/public-quote-status";
import { QuoteSummary } from "@/components/quote-summary";
import { StatusBadge } from "@/components/status-badge";
import { buttonClass } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { formatDateBR } from "@/domain/dates";
import { getAppUrl } from "@/lib/app-url";
import { approveQuoteAction, requestChangesAction } from "@/server/actions/public-quote";
import { pixQrDataUrl } from "@/server/pix-qr";
import { buildQuoteView, publicQuoteView } from "@/server/quote-view";
import { getQuoteByToken } from "@/server/repositories/quotes";

export const metadata: Metadata = { title: "Orçamento", robots: { index: false, follow: false } };

async function PublicQuote({ params }: Pick<PageProps<"/o/[token]">, "params">) {
  // Request time only: the quote changes with every approval, so neither its data nor
  // `new Date()` may end up in a prerender.
  await io();
  const { token } = await params;
  const [quote, appUrl] = await Promise.all([getQuoteByToken(getDb(), token), getAppUrl()]);
  if (!quote) notFound();
  const view = publicQuoteView(buildQuoteView(quote, new Date(), appUrl));
  // The version on screen: an answer is refused if the provider edits the quote after this.
  const version = view.sentAt?.getTime() ?? 0;
  const qrSrc = view.depositPix ? await pixQrDataUrl(view.depositPix.payload) : null;
  const { provider } = view;
  const canAskWhatsapp = (view.status === "sent" || view.status === "viewed") && provider.whatsappUrl;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 py-6 sm:py-10">
      <header className="flex items-center gap-4">
        {provider.logoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- data: URL stored in the profile
          <img src={provider.logoDataUrl} alt={`Logo de ${provider.businessName}`} className="size-16 shrink-0 rounded-xl object-contain ring-1 ring-slate-200" />
        ) : (
          <div aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-xl font-bold text-white">
            {provider.initials}
          </div>
        )}
        <div className="min-w-0 wrap-anywhere">
          <p className="text-lg font-semibold text-slate-900">{provider.businessName}</p>
          <p className="text-sm text-slate-600">{provider.documentLabel}</p>
          <p className="text-sm text-slate-600">
            {provider.city} · {provider.phoneLabel}
          </p>
        </div>
      </header>

      <Card className="space-y-2 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold text-slate-900">Orçamento nº {view.numberLabel}</h1>
          <StatusBadge status={view.status} />
        </div>
        <p className="wrap-anywhere text-slate-800">Para {view.client.name}</p>
        <p className="text-sm text-slate-600">
          {view.sentAt ? `Enviado em ${formatDateBR(view.sentAt)}` : null}
          {view.sentAt && view.expiresAt ? " · " : null}
          {view.expiresAt ? `Válido até ${formatDateBR(view.expiresAt)}` : null}
        </p>
      </Card>

      <QuoteSummary view={view} />

      <PublicQuoteStatus
        view={view}
        token={token}
        qrSrc={qrSrc}
        approve={approveQuoteAction.bind(null, token, version)}
        requestChanges={requestChangesAction.bind(null, token, version)}
      />

      <div className="flex flex-wrap gap-3">
        <a href={`/o/${token}/pdf`} className={buttonClass("secondary")}>
          Baixar PDF
        </a>
        {canAskWhatsapp ? (
          <a href={provider.whatsappUrl!} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
            Tirar dúvida no WhatsApp
          </a>
        ) : null}
      </div>

      <footer className="pt-4 text-center text-xs text-slate-500">Orçamento feito com Orçamento Rápido</footer>
    </main>
  );
}

function PublicQuoteSkeleton() {
  return (
    <div role="status" aria-label="Carregando orçamento" className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 py-6">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function PublicQuotePage({ params }: PageProps<"/o/[token]">) {
  return (
    <Suspense fallback={<PublicQuoteSkeleton />}>
      <PublicQuote params={params} />
    </Suspense>
  );
}
