import Link from "next/link";
import { formatDateBR } from "@/domain/dates";
import { formatBRL } from "@/domain/money";
import { quoteNumberLabel } from "@/server/quote-view";
import type { QuoteListItem } from "@/server/repositories/quotes";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";

/** Table on desktop, cards on mobile. Each row links to the quote detail. */
export function QuoteList({ quotes }: { quotes: QuoteListItem[] }) {
  return (
    <Card className="overflow-hidden">
      <table className="hidden w-full text-left text-sm md:table">
        <caption className="sr-only">Orçamentos</caption>
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-5 py-3">Nº</th>
            <th scope="col" className="px-5 py-3">Cliente</th>
            <th scope="col" className="px-5 py-3 text-right">Total</th>
            <th scope="col" className="px-5 py-3">Status</th>
            <th scope="col" className="px-5 py-3">Atualizado em</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {quotes.map((quote) => (
            <tr key={quote.id} className="hover:bg-slate-50">
              <td className="px-5 py-3 font-medium">
                <Link href={`/painel/orcamentos/${quote.id}`} className="rounded text-emerald-800 hover:underline">
                  {quoteNumberLabel(quote.number)}
                </Link>
              </td>
              <td className="wrap-anywhere px-5 py-3 text-slate-900">{quote.clientName}</td>
              <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-900">{formatBRL(quote.totalCents)}</td>
              <td className="px-5 py-3">
                <StatusBadge status={quote.effectiveStatus} />
              </td>
              <td className="px-5 py-3 text-slate-600">{formatDateBR(quote.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-200 md:hidden">
        {quotes.map((quote) => (
          <li key={quote.id}>
            <Link href={`/painel/orcamentos/${quote.id}`} className="block px-4 py-4 hover:bg-slate-50">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 wrap-anywhere font-medium text-slate-900">
                  <span className="text-emerald-800">{quoteNumberLabel(quote.number)}</span> · {quote.clientName}
                </span>
                <StatusBadge status={quote.effectiveStatus} />
              </span>
              <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                <span className="font-semibold text-slate-900">{formatBRL(quote.totalCents)}</span>
                <span className="text-slate-500">Atualizado em {formatDateBR(quote.updatedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
