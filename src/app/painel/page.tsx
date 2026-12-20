import type { Metadata } from "next";
import { Suspense } from "react";
import { QuoteList } from "@/components/quote-list";
import { StatCard } from "@/components/stat-card";
import { StatusFilter } from "@/components/status-filter";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { monthNameBR } from "@/domain/dates";
import { formatBRL } from "@/domain/money";
import { QUOTE_STATUSES, STATUS_LABELS, type QuoteStatus } from "@/domain/quote-status";
import { getProfile } from "@/server/repositories/profiles";
import { approvedTotalForMonth, countByStatus, listQuotes } from "@/server/repositories/quotes";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Orçamentos" };

function parseStatus(value: string | string[] | undefined): QuoteStatus | null {
  return typeof value === "string" && (QUOTE_STATUSES as string[]).includes(value) ? (value as QuoteStatus) : null;
}

async function Dashboard({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const user = await requireUser();
  const db = getDb();
  const now = new Date();
  const status = parseStatus((await searchParams).status);
  const [profile, counts, approvedTotal, quotes] = await Promise.all([
    getProfile(db, user.id),
    countByStatus(db, user.id, now),
    approvedTotalForMonth(db, user.id, now),
    listQuotes(db, user.id, status ? { status } : {}, now),
  ]);
  const hasAny = QUOTE_STATUSES.some((s) => counts[s] > 0);

  return (
    <>
      <PageHeader
        title={`Olá, ${user.name}`}
        description="Acompanhe seus orçamentos."
        actions={profile ? <ButtonLink href="/painel/orcamentos/novo">Novo orçamento</ButtonLink> : null}
      />
      {!profile ? (
        <Card className="p-8 text-center">
          <p className="font-medium text-slate-900">Comece completando seu perfil.</p>
          <p className="mt-1 text-sm text-slate-600">
            Nome do negócio, telefone e chave Pix aparecem nos orçamentos e geram o Pix do sinal.
          </p>
          <ButtonLink href="/painel/perfil?boas-vindas=1" className="mt-4">
            Completar perfil
          </ButtonLink>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={`Aprovado em ${monthNameBR(now)}`} value={formatBRL(approvedTotal)} />
            <StatCard label="Aguardando resposta" value={counts.sent + counts.viewed} hint="Enviados e visualizados" />
            <StatCard label="Ajustes pedidos" value={counts.changes_requested} />
          </div>
          {hasAny ? <StatusFilter counts={counts} active={status} /> : null}
          {quotes.length > 0 ? (
            <QuoteList quotes={quotes} />
          ) : (
            <Card className="p-8 text-center">
              {hasAny && status ? (
                <>
                  <p className="font-medium text-slate-900">Nenhum orçamento com status “{STATUS_LABELS[status]}”.</p>
                  <ButtonLink href="/painel" variant="secondary" className="mt-4">
                    Ver todos
                  </ButtonLink>
                </>
              ) : (
                <>
                  <p className="font-medium text-slate-900">Você ainda não criou nenhum orçamento.</p>
                  <p className="mt-1 text-sm text-slate-600">Monte o primeiro e envie o link ao cliente.</p>
                  <ButtonLink href="/painel/orcamentos/novo" className="mt-4">
                    Novo orçamento
                  </ButtonLink>
                </>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/painel">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
