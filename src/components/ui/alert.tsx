import type { ComponentProps } from "react";

type Tone = "error" | "success" | "info" | "warning";

const tones: Record<Tone, string> = {
  error: "bg-rose-50 text-rose-800 ring-rose-200",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  warning: "bg-amber-50 text-amber-900 ring-amber-200",
};

export function Alert({ tone = "info", children, className = "", ...props }: ComponentProps<"div"> & { tone?: Tone }) {
  return (
    <div
      {...props}
      role={tone === "error" ? "alert" : "status"}
      className={`wrap-anywhere rounded-lg px-4 py-3 text-sm ring-1 ring-inset ${tones[tone]} ${className}`}
    >
      {children}
    </div>
  );
}
