import { formatDocument } from "@/domain/documents";
import { formatPercent, formatQuantity } from "@/domain/money";
import { formatPhone, quoteWhatsappMessage, whatsappLink } from "@/domain/phone";
import { buildStaticPixPayload, pixTxid } from "@/domain/pix/br-code";
import { canEdit, effectiveStatus, quoteVersion, STATUS_LABELS, type QuoteStatus } from "@/domain/quote-status";
import type { QuoteWithRelations } from "@/server/repositories/quotes";

/** Everything the detail page, the public page and the PDF show about a quote. */
export type QuoteView = {
  id: string;
  number: number;
  /** what the provider has on screen, see quoteVersion */
  version: number;
  /** "0042" */
  numberLabel: string;
  status: QuoteStatus;
  statusLabel: string;
  canEdit: boolean;
  publicToken: string;
  publicUrl: string;
  provider: {
    businessName: string;
    initials: string;
    /** "CNPJ 12.ABC.345/01DE-35" */
    documentLabel: string;
    phoneLabel: string;
    city: string;
    logoDataUrl: string | null;
    /** wa.me link for the client to talk to the provider */
    whatsappUrl: string;
  };
  client: { name: string; whatsappLabel: string | null; email: string | null };
  items: {
    id: string;
    description: string;
    unit: string;
    quantityLabel: string;
    unitPriceCents: number;
    totalCents: number;
  }[];
  subtotalCents: number;
  /** "Desconto (10%)", "Desconto" or null when there is no discount */
  discountLabel: string | null;
  discountCents: number;
  totalCents: number;
  depositPercent: number;
  depositCents: number;
  validityDays: number;
  terms: string;
  createdAt: Date;
  sentAt: Date | null;
  expiresAt: Date | null;
  viewedAt: Date | null;
  approvedAt: Date | null;
  approvedByName: string | null;
  changesRequestedAt: Date | null;
  changesRequestMessage: string | null;
  paidAt: Date | null;
  /** wa.me link that sends the quote to the client; null without a client WhatsApp */
  clientWhatsappUrl: string | null;
  /** Static Pix for the deposit: only once approved and when there is a deposit */
  depositPix: { payload: string; amountCents: number } | null;
};

const NAME_PARTICLES = new Set(["da", "das", "de", "do", "dos", "e"]);

export function quoteNumberLabel(number: number): string {
  return String(number).padStart(4, "0");
}

/** Monogram for providers without a logo: "Elétrica Duarte" → "ED". */
export function initialsOf(name: string): string {
  const initials = name
    .split(/\s+/)
    .filter((word) => !NAME_PARTICLES.has(word.toLocaleLowerCase("pt-BR")))
    .flatMap((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? []); // skips emoji and punctuation
  if (initials.length === 0) return "?";
  const last = initials.length > 1 ? initials[initials.length - 1] : "";
  return (initials[0] + last).toLocaleUpperCase("pt-BR");
}

export type QuoteActionsView = Pick<
  QuoteView,
  "id" | "version" | "status" | "numberLabel" | "publicUrl" | "clientWhatsappUrl"
>;

/** What the action buttons need in the browser: the whole view would send the logo along. */
export function quoteActionsView(view: QuoteView): QuoteActionsView {
  const { id, version, status, numberLabel, publicUrl, clientWhatsappUrl } = view;
  return { id, version, status, numberLabel, publicUrl, clientWhatsappUrl };
}

/** What the public link may show: the client's contacts stay with the provider. */
export function publicQuoteView(view: QuoteView): QuoteView {
  return { ...view, client: { ...view.client, whatsappLabel: null, email: null }, clientWhatsappUrl: null };
}

export function buildQuoteView(quote: QuoteWithRelations, now: Date, appUrl: string): QuoteView {
  const { profile, client } = quote;
  const status = effectiveStatus(quote, now);
  const numberLabel = quoteNumberLabel(quote.number);
  const publicUrl = `${appUrl.replace(/\/+$/, "")}/o/${quote.publicToken}`;

  const clientWhatsappUrl = client.whatsapp
    ? whatsappLink(
        client.whatsapp,
        quoteWhatsappMessage({
          clientName: client.name,
          businessName: profile.businessName,
          quoteNumber: numberLabel,
          totalCents: quote.totalCents,
          validUntil: quote.expiresAt,
          url: publicUrl,
        }),
      )
    : null;

  const depositPix =
    status === "approved" && quote.depositCents > 0
      ? {
          amountCents: quote.depositCents,
          payload: buildStaticPixPayload({
            key: profile.pixKey,
            merchantName: profile.businessName,
            merchantCity: profile.city,
            amountCents: quote.depositCents,
            txid: pixTxid(quote.number),
            description: `Orçamento ${numberLabel}`,
          }),
        }
      : null;

  let discountLabel: string | null = null;
  if (quote.discountType === "percent" && quote.discountCents > 0) {
    discountLabel = `Desconto (${formatPercent(quote.discountValue)})`;
  } else if (quote.discountType === "amount" && quote.discountCents > 0) {
    discountLabel = "Desconto";
  }

  return {
    id: quote.id,
    number: quote.number,
    version: quoteVersion(quote),
    numberLabel,
    status,
    statusLabel: STATUS_LABELS[status],
    canEdit: canEdit(quote, now),
    publicToken: quote.publicToken,
    publicUrl,
    provider: {
      businessName: profile.businessName,
      initials: initialsOf(profile.businessName),
      documentLabel: `${profile.documentType.toUpperCase()} ${formatDocument(profile.document)}`,
      phoneLabel: formatPhone(profile.phone),
      city: profile.city,
      logoDataUrl: profile.logoDataUrl,
      whatsappUrl: whatsappLink(profile.phone, `Olá! Tenho uma dúvida sobre o orçamento nº ${numberLabel}.`),
    },
    client: {
      name: client.name,
      whatsappLabel: client.whatsapp ? formatPhone(client.whatsapp) : null,
      email: client.email,
    },
    items: quote.items.map((item) => ({
      id: item.id,
      description: item.description,
      unit: item.unit,
      quantityLabel: formatQuantity(item.quantityMilli),
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
    })),
    subtotalCents: quote.subtotalCents,
    discountLabel,
    discountCents: quote.discountCents,
    totalCents: quote.totalCents,
    depositPercent: quote.depositPercent,
    depositCents: quote.depositCents,
    validityDays: quote.validityDays,
    terms: quote.terms,
    createdAt: quote.createdAt,
    sentAt: quote.sentAt,
    expiresAt: quote.expiresAt,
    viewedAt: quote.viewedAt,
    approvedAt: quote.approvedAt,
    approvedByName: quote.approvedByName,
    changesRequestedAt: quote.changesRequestedAt,
    changesRequestMessage: quote.changesRequestMessage,
    paidAt: quote.paidAt,
    clientWhatsappUrl,
    depositPix,
  };
}
