import Link from "next/link";
import { QUOTE_STATUSES, STATUS_LABELS, type QuoteStatus } from "@/domain/quote-status";

/** Filter links (?status=) with a count per status. "Todos" comes first. */
export function StatusFilter({
  counts,
  active,
}: {
  counts: Record<QuoteStatus, number>;
  active: QuoteStatus | null;
}) {
  const total = QUOTE_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  const options: { href: string; label: string; count: number; current: boolean }[] = [
    { href: "/painel", label: "Todos", count: total, current: active === null },
    ...QUOTE_STATUSES.map((status) => ({
      href: `/painel?status=${status}`,
      label: STATUS_LABELS[status],
      count: counts[status],
      current: active === status,
    })),
  ];
  return (
    <nav aria-label="Filtrar por status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map((option) => (
        <Link
          key={option.href}
          href={option.href}
          aria-current={option.current ? "page" : undefined}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors ${
            option.current
              ? "bg-emerald-700 text-white ring-emerald-700"
              : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
          }`}
        >
          {option.label}
          <span
            className={`rounded-full px-1.5 text-xs tabular-nums ${option.current ? "bg-emerald-800 text-white" : "bg-slate-100 text-slate-600"}`}
          >
            {option.count}
          </span>
        </Link>
      ))}
    </nav>
  );
}
