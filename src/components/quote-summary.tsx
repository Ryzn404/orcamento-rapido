import { formatBRL, formatPercent } from "@/domain/money";
import { formatDateBR, formatDays } from "@/domain/dates";
import type { QuoteView } from "@/server/quote-view";
import { Card } from "@/components/ui/card";

/** Items, totals and conditions of a quote. Used on the detail page and on the public page. */
export function QuoteSummary({ view }: { view: QuoteView }) {
  return (
    <Card>
      <div className="px-5 pt-5">
        <h2 className="text-base font-semibold text-slate-900">Itens</h2>
      </div>
      <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200 sm:grid sm:grid-cols-[minmax(0,1fr)_fit-content(8rem)_auto_auto] sm:gap-x-4">
        <li
          aria-hidden
          className="col-span-full hidden grid-cols-subgrid px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid"
        >
          <span>Descrição</span>
          <span className="text-right">Qtd.</span>
          <span className="text-right">Unitário</span>
          <span className="text-right">Total</span>
        </li>
        {view.items.map((item) => (
          <li key={item.id} className="col-span-full px-5 py-3 sm:grid sm:grid-cols-subgrid sm:items-center">
            <p className="wrap-anywhere font-medium text-slate-900">{item.description}</p>
            <p className="mt-0.5 wrap-anywhere text-sm text-slate-600 sm:mt-0 sm:text-right">
              {item.quantityLabel} {item.unit}
              <span className="sm:hidden"> × {formatBRL(item.unitPriceCents)}</span>
            </p>
            <p className="hidden text-sm text-slate-600 sm:block sm:text-right">{formatBRL(item.unitPriceCents)}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 sm:mt-0 sm:text-right">{formatBRL(item.totalCents)}</p>
          </li>
        ))}
      </ul>
      <dl className="space-y-2 px-5 py-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Subtotal</dt>
          <dd className="font-medium text-slate-900">{formatBRL(view.subtotalCents)}</dd>
        </div>
        {view.discountLabel ? (
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">{view.discountLabel}</dt>
            <dd className="font-medium text-rose-700">− {formatBRL(view.discountCents)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base">
          <dt className="font-semibold text-slate-900">Total</dt>
          <dd className="font-semibold text-slate-900">{formatBRL(view.totalCents)}</dd>
        </div>
        {view.depositCents > 0 ? (
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Sinal ({formatPercent(view.depositPercent * 100)})</dt>
            <dd className="font-medium text-slate-900">{formatBRL(view.depositCents)}</dd>
          </div>
        ) : null}
      </dl>
      <div className="space-y-3 border-t border-slate-200 px-5 py-4 text-sm text-slate-700">
        <p>
          {view.expiresAt
            ? `Válido até ${formatDateBR(view.expiresAt)}.`
            : `Validade de ${formatDays(view.validityDays)}, contada a partir do envio.`}
        </p>
        {view.terms ? (
          <div>
            <h3 className="font-semibold text-slate-900">Condições</h3>
            <p className="mt-1 whitespace-pre-line wrap-anywhere">{view.terms}</p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
