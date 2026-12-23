import { formatDateTimeBR } from "@/domain/dates";
import type { QuoteView } from "@/server/quote-view";
import { Card } from "@/components/ui/card";

type Event = { label: string; at: Date; note?: string | null };

function events(view: QuoteView): Event[] {
  const list: Event[] = [{ label: "Criado", at: view.createdAt }];
  if (view.sentAt) list.push({ label: "Enviado ao cliente", at: view.sentAt });
  if (view.viewedAt) list.push({ label: "Visualizado pelo cliente", at: view.viewedAt });
  if (view.changesRequestedAt) {
    list.push({ label: "Ajuste solicitado", at: view.changesRequestedAt, note: view.changesRequestMessage });
  }
  if (view.approvedAt) {
    list.push({ label: view.approvedByName ? `Aprovado por ${view.approvedByName}` : "Aprovado", at: view.approvedAt });
  }
  if (view.paidAt) list.push({ label: "Pago", at: view.paidAt });
  return list.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function QuoteTimeline({ view }: { view: QuoteView }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">Linha do tempo</h2>
      <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
        {events(view).map((event) => (
          <li key={event.label} className="relative wrap-anywhere">
            <span aria-hidden className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-4 ring-white" />
            <p className="text-sm font-medium text-slate-900">{event.label}</p>
            <p className="text-xs text-slate-500">
              <time dateTime={event.at.toISOString()}>{formatDateTimeBR(event.at)}</time>
            </p>
            {event.note ? <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{event.note}</p> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
