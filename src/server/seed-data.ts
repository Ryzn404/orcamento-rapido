import { monthRange } from "@/domain/dates";
import { calcQuoteTotals, type Discount, type QuoteTotals } from "@/domain/quote-calc";
import { computeExpiresAt, type StoredQuoteStatus } from "@/domain/quote-status";
import type { ProfileInput } from "@/domain/schemas";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";

/**
 * Fictitious demo data. Pure: every date is derived from `now`, so the demo
 * always looks fresh (approved this month, one quote expired, and so on).
 */

export type SeedService = { name: string; unit: string; defaultPriceCents: number };
export type SeedClient = { name: string; whatsapp: string | null; email: string | null };
export type SeedQuoteItem = {
  serviceIndex?: number;
  description: string;
  unit: string;
  quantityMilli: number;
  unitPriceCents: number;
};
export type SeedQuote = {
  clientIndex: number;
  items: SeedQuoteItem[];
  discount: Discount;
  depositPercent: number;
  validityDays: number;
  terms: string;
  status: StoredQuoteStatus;
  createdAt: Date;
  sentAt: Date | null;
  expiresAt: Date | null;
  viewedAt: Date | null;
  approvedAt: Date | null;
  approvedByName: string | null;
  changesRequestedAt: Date | null;
  changesRequestMessage: string | null;
  paidAt: Date | null;
  totals: QuoteTotals;
};
export type Seed = {
  owner: { name: string; email: string; password: string };
  profile: ProfileInput;
  services: SeedService[];
  clients: SeedClient[];
  quotes: SeedQuote[];
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const TERMS =
  "Materiais por conta do contratante, salvo indicação em contrário. Garantia de 90 dias sobre o serviço executado. " +
  "O sinal reserva a data; o saldo é pago na conclusão.";

const SERVICES: SeedService[] = [
  { name: "Visita técnica", unit: "un", defaultPriceCents: 12000 },
  { name: "Instalação de tomada", unit: "ponto", defaultPriceCents: 8500 },
  { name: "Instalação de chuveiro elétrico", unit: "un", defaultPriceCents: 15000 },
  { name: "Troca de disjuntor", unit: "un", defaultPriceCents: 9500 },
  { name: "Instalação de luminária", unit: "un", defaultPriceCents: 11000 },
  { name: "Passagem de fiação", unit: "metro", defaultPriceCents: 1850 },
  { name: "Montagem de quadro de distribuição", unit: "un", defaultPriceCents: 68000 },
  { name: "Mão de obra", unit: "hora", defaultPriceCents: 9000 },
];

const CLIENTS: SeedClient[] = [
  { name: "Carla Mendes", whatsapp: "5511987650101", email: "carla.mendes@email.example" },
  { name: "Roberto Almeida", whatsapp: "5511987650102", email: "roberto.almeida@email.example" },
  { name: "Fernanda Lima", whatsapp: "5511987650103", email: null },
  { name: "Paulo Nogueira", whatsapp: "5511987650104", email: "paulo.nogueira@email.example" },
  { name: "Juliana Prado", whatsapp: "5511987650105", email: "juliana.prado@email.example" },
  { name: "Condomínio Residencial Ipê Amarelo", whatsapp: "5511987650106", email: "sindico@ipeamarelo.example" },
];

/** A catalog service as a quote line. `quantity` in thousandths. */
function line(serviceIndex: number, quantityMilli: number, unitPriceCents?: number): SeedQuoteItem {
  const service = SERVICES[serviceIndex];
  return {
    serviceIndex,
    description: service.name,
    unit: service.unit,
    quantityMilli,
    unitPriceCents: unitPriceCents ?? service.defaultPriceCents,
  };
}

export function buildSeed(now: Date): Seed {
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const monthStart = monthRange(now).start;
  /** Moves a date forward so it falls inside the current month (never past `now`). */
  const insideMonth = (date: Date) =>
    new Date(Math.min(now.getTime(), Math.max(date.getTime(), monthStart.getTime() + MINUTE)));

  type Lifecycle = Partial<
    Pick<
      SeedQuote,
      | "sentAt"
      | "viewedAt"
      | "approvedAt"
      | "approvedByName"
      | "changesRequestedAt"
      | "changesRequestMessage"
      | "paidAt"
    >
  >;
  type Spec = {
    clientIndex: number;
    items: SeedQuoteItem[];
    discount?: Discount;
    depositPercent: number;
    validityDays?: number;
    status: StoredQuoteStatus;
    createdAt: Date;
  } & Lifecycle;

  const make = (spec: Spec): SeedQuote => {
    const validityDays = spec.validityDays ?? 15;
    const discount = spec.discount ?? null;
    const sentAt = spec.sentAt ?? null;
    return {
      clientIndex: spec.clientIndex,
      items: spec.items,
      discount,
      depositPercent: spec.depositPercent,
      validityDays,
      terms: TERMS,
      status: spec.status,
      createdAt: spec.createdAt,
      sentAt,
      expiresAt: sentAt ? computeExpiresAt(sentAt, validityDays) : null,
      viewedAt: spec.viewedAt ?? null,
      approvedAt: spec.approvedAt ?? null,
      approvedByName: spec.approvedByName ?? null,
      changesRequestedAt: spec.changesRequestedAt ?? null,
      changesRequestMessage: spec.changesRequestMessage ?? null,
      paidAt: spec.paidAt ?? null,
      totals: calcQuoteTotals({ items: spec.items, discount, depositPercent: spec.depositPercent }),
    };
  };

  const recentApproval = insideMonth(ago(2 * HOUR));
  const thisMonthApproval = insideMonth(ago(5 * DAY));
  const thisMonthPayment = new Date(
    Math.min(now.getTime(), Math.max(ago(1 * DAY).getTime(), thisMonthApproval.getTime() + MINUTE)),
  );

  const quotes: SeedQuote[] = [
    // 1. paid, last month
    make({
      clientIndex: 0,
      items: [line(2, 1000), line(7, 2000)],
      depositPercent: 50,
      status: "paid",
      createdAt: ago(46 * DAY),
      sentAt: ago(45 * DAY),
      viewedAt: ago(44 * DAY),
      approvedAt: ago(40 * DAY),
      approvedByName: "Carla Mendes",
      paidAt: ago(38 * DAY),
    }),
    // 2. stored as "sent" but past its validity: shows as expired
    make({
      clientIndex: 1,
      items: [line(4, 3000), line(5, 12500)],
      depositPercent: 30,
      validityDays: 10,
      status: "sent",
      createdAt: ago(25 * DAY + 2 * HOUR),
      sentAt: ago(25 * DAY),
    }),
    // 3. approved nine days ago, 5% discount
    make({
      clientIndex: 5,
      items: [line(6, 1000), line(5, 40000), line(3, 4000)],
      discount: { type: "percent", basisPoints: 500 },
      depositPercent: 40,
      status: "approved",
      createdAt: ago(13 * DAY),
      sentAt: ago(12 * DAY),
      viewedAt: ago(11 * DAY),
      approvedAt: ago(9 * DAY),
      approvedByName: "Marcos Ferreira (síndico)",
    }),
    // 4. client asked for changes
    make({
      clientIndex: 4,
      items: [line(1, 4000), line(0, 1000)],
      depositPercent: 30,
      status: "changes_requested",
      createdAt: ago(6 * DAY + HOUR),
      sentAt: ago(6 * DAY),
      viewedAt: ago(5 * DAY),
      changesRequestedAt: ago(4 * DAY),
      changesRequestMessage:
        "Boa tarde! Podem incluir mais duas tomadas na sala e rever o valor da visita técnica? Obrigada.",
    }),
    // 5. paid this month, R$ 50,00 off
    make({
      clientIndex: 3,
      items: [line(2, 2000), line(3, 1000), line(7, 1500)],
      discount: { type: "amount", cents: 5000 },
      depositPercent: 50,
      status: "paid",
      createdAt: new Date(thisMonthApproval.getTime() - 3 * DAY),
      sentAt: new Date(thisMonthApproval.getTime() - 2 * DAY),
      viewedAt: new Date(thisMonthApproval.getTime() - 1 * DAY),
      approvedAt: thisMonthApproval,
      approvedByName: "Paulo Nogueira",
      paidAt: thisMonthPayment,
    }),
    // 6. viewed
    make({
      clientIndex: 2,
      items: [line(4, 2000), line(1, 1000)],
      depositPercent: 30,
      status: "viewed",
      createdAt: ago(3 * DAY + 2 * HOUR),
      sentAt: ago(3 * DAY),
      viewedAt: ago(2 * DAY),
    }),
    // 7. sent yesterday
    make({
      clientIndex: 1,
      items: [line(0, 1000), line(3, 2000)],
      depositPercent: 30,
      status: "sent",
      createdAt: ago(1 * DAY + 3 * HOUR),
      sentAt: ago(1 * DAY),
    }),
    // 8. approved a moment ago
    make({
      clientIndex: 0,
      items: [line(6, 1000), line(7, 4000)],
      depositPercent: 40,
      status: "approved",
      createdAt: new Date(recentApproval.getTime() - 3 * DAY - HOUR),
      sentAt: new Date(recentApproval.getTime() - 3 * DAY),
      viewedAt: new Date(recentApproval.getTime() - 2 * DAY),
      approvedAt: recentApproval,
      approvedByName: "Carla Mendes",
    }),
    // 9. draft
    make({
      clientIndex: 5,
      items: [line(4, 6000), line(5, 25000)],
      depositPercent: 30,
      status: "draft",
      createdAt: ago(4 * HOUR),
    }),
  ];

  return {
    owner: { name: "Marina Duarte", email: DEMO_EMAIL, password: DEMO_PASSWORD },
    profile: {
      businessName: "Elétrica Duarte",
      document: "D7U4E2R6A0K186",
      documentType: "cnpj",
      phone: "5511987650100",
      city: "São Paulo",
      pixKeyType: "evp",
      pixKey: "40cdb5d4-2952-4f83-a44b-526677cb8470",
    },
    services: SERVICES,
    clients: CLIENTS,
    quotes,
  };
}
