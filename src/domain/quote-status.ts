import { endOfDayInZone } from "./dates";

/**
 * Quote life cycle:
 * draft → sent → viewed → approved | changes_requested | expired → paid.
 * "expired" is derived from expiresAt and never stored. Transitions are pure:
 * they return the fields to persist or throw QuoteTransitionError.
 */
export type StoredQuoteStatus = "draft" | "sent" | "viewed" | "approved" | "changes_requested" | "paid";
export type QuoteStatus = StoredQuoteStatus | "expired";

export const QUOTE_STATUSES: QuoteStatus[] = [
  "draft",
  "sent",
  "viewed",
  "changes_requested",
  "approved",
  "expired",
  "paid",
];

export const STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: "Rascunho",
  sent: "Enviado",
  viewed: "Visualizado",
  approved: "Aprovado",
  changes_requested: "Ajuste solicitado",
  expired: "Expirado",
  paid: "Pago",
};

export type QuoteState = {
  status: StoredQuoteStatus;
  validityDays: number;
  expiresAt: Date | null;
};

export type QuotePatch = Partial<{
  status: StoredQuoteStatus;
  sentAt: Date;
  expiresAt: Date;
  viewedAt: Date | null;
  approvedAt: Date;
  approvedByName: string;
  changesRequestedAt: Date;
  changesRequestMessage: string;
  paidAt: Date;
}>;

export type TransitionErrorCode = "not_allowed" | "expired" | "invalid_input" | "stale";

export class QuoteTransitionError extends Error {
  constructor(
    readonly code: TransitionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "QuoteTransitionError";
  }
}

export function computeExpiresAt(sentAt: Date, validityDays: number): Date {
  return endOfDayInZone(sentAt, validityDays);
}

export function effectiveStatus(quote: QuoteState, now: Date): QuoteStatus {
  const open = quote.status === "sent" || quote.status === "viewed";
  if (open && quote.expiresAt && now.getTime() > quote.expiresAt.getTime()) return "expired";
  return quote.status;
}

function sendPatch(quote: QuoteState, now: Date): QuotePatch {
  return { status: "sent", sentAt: now, expiresAt: computeExpiresAt(now, quote.validityDays), viewedAt: null };
}

export function markSent(quote: QuoteState, now: Date): QuotePatch {
  const status = effectiveStatus(quote, now);
  if (status !== "draft" && status !== "changes_requested" && status !== "expired") {
    throw new QuoteTransitionError("not_allowed", "Este orçamento já está com o cliente.");
  }
  return sendPatch(quote, now);
}

export function recordView(quote: QuoteState, now: Date): QuotePatch | null {
  return effectiveStatus(quote, now) === "sent" ? { status: "viewed", viewedAt: now } : null;
}

function assertAwaitingAnswer(quote: QuoteState, now: Date): void {
  const status = effectiveStatus(quote, now);
  if (status === "expired") {
    throw new QuoteTransitionError("expired", "Este orçamento expirou. Peça uma nova versão ao prestador.");
  }
  if (status !== "sent" && status !== "viewed") {
    throw new QuoteTransitionError("not_allowed", "Este orçamento já foi respondido.");
  }
}

export function approve(quote: QuoteState, name: string, now: Date): QuotePatch {
  assertAwaitingAnswer(quote, now);
  const approvedByName = name.trim();
  if (approvedByName.length < 2 || approvedByName.length > 100) {
    throw new QuoteTransitionError("invalid_input", "Informe seu nome para aprovar.");
  }
  return { status: "approved", approvedAt: now, approvedByName };
}

export function requestChanges(quote: QuoteState, message: string, now: Date): QuotePatch {
  assertAwaitingAnswer(quote, now);
  const changesRequestMessage = message.trim();
  if (changesRequestMessage.length < 3 || changesRequestMessage.length > 1000) {
    throw new QuoteTransitionError("invalid_input", "Escreva o que precisa ser ajustado (3 a 1000 caracteres).");
  }
  return { status: "changes_requested", changesRequestedAt: now, changesRequestMessage };
}

export function markPaid(quote: QuoteState, now: Date): QuotePatch {
  if (quote.status !== "approved") {
    throw new QuoteTransitionError("not_allowed", "Só um orçamento aprovado pode ser marcado como pago.");
  }
  return { status: "paid", paidAt: now };
}

export function canEdit(quote: QuoteState, now: Date): boolean {
  const status = effectiveStatus(quote, now);
  return status !== "approved" && status !== "paid";
}

/** Fields to persist after the provider edits a quote. */
export function afterEdit(quote: QuoteState, now: Date): QuotePatch {
  if (!canEdit(quote, now)) {
    throw new QuoteTransitionError("not_allowed", "Orçamentos aprovados ou pagos não podem ser editados.");
  }
  return quote.status === "draft" ? {} : sendPatch(quote, now);
}

/**
 * Identifies what the provider has on screen (ms). It changes when the provider edits or sends the
 * quote and when the client asks for changes, but not when the client only opens the link.
 */
export function quoteVersion(quote: {
  status: StoredQuoteStatus;
  updatedAt: Date;
  sentAt: Date | null;
  changesRequestedAt: Date | null;
}): number {
  if (quote.status === "draft") return quote.updatedAt.getTime();
  return Math.max(quote.sentAt?.getTime() ?? 0, quote.changesRequestedAt?.getTime() ?? 0);
}

/** Why an edit was not saved, for a quote that changed after the form was opened. */
export function staleEditMessage(quote: { status: StoredQuoteStatus; changesRequestMessage: string | null }): string {
  if (quote.status === "changes_requested") {
    return `O cliente pediu um ajuste enquanto você editava: “${quote.changesRequestMessage}”. Confira o orçamento e salve de novo para enviar esta versão.`;
  }
  return "Este orçamento mudou em outra janela enquanto você editava. Se salvar de novo, esta versão substitui a outra.";
}
