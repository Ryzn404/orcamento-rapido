import { STATUS_LABELS, type QuoteStatus } from "@/domain/quote-status";

const styles: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-700 ring-slate-300",
  sent: "bg-sky-50 text-sky-800 ring-sky-200",
  viewed: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  changes_requested: "bg-amber-50 text-amber-900 ring-amber-300",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  expired: "bg-rose-50 text-rose-800 ring-rose-200",
  paid: "bg-emerald-700 text-white ring-emerald-800",
};

export function StatusBadge({ status, className = "" }: { status: QuoteStatus; className?: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]} ${className}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
