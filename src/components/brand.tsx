import Link from "next/link";

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-emerald-700" />
      <path d="M10 8h9l5 5v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z" className="fill-white" />
      <path d="M19 8v5h5" className="fill-emerald-200" />
      <path
        d="m12 18.5 2.5 2.5 5-5"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-emerald-700"
      />
    </svg>
  );
}

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-lg font-semibold tracking-tight text-slate-900">
      <BrandMark className="h-8 w-8 shrink-0" />
      <span className="leading-tight">Orçamento Rápido</span>
    </Link>
  );
}
