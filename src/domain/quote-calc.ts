import { divRoundHalfUp, lineTotalCents } from "./money";

export type Discount =
  | { type: "percent"; basisPoints: number }
  | { type: "amount"; cents: number }
  | null;

export type QuoteTotalsInput = {
  items: { quantityMilli: number; unitPriceCents: number }[];
  discount: Discount;
  /** 0–100 */
  depositPercent: number;
};

export type QuoteTotals = {
  lineTotals: number[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  depositCents: number;
};

/** Computes every amount of a quote in integer cents, rounding half up. */
export function calcQuoteTotals({ items, discount, depositPercent }: QuoteTotalsInput): QuoteTotals {
  const lineTotals = items.map((item) => lineTotalCents(item.quantityMilli, item.unitPriceCents));
  const subtotalCents = lineTotals.reduce((sum, value) => sum + value, 0);

  let discountCents = 0;
  if (discount?.type === "percent") {
    discountCents = Number(divRoundHalfUp(BigInt(subtotalCents) * BigInt(discount.basisPoints), 10000n));
  } else if (discount?.type === "amount") {
    discountCents = discount.cents;
  }
  discountCents = Math.min(discountCents, subtotalCents);

  const totalCents = subtotalCents - discountCents;
  const depositCents = Number(divRoundHalfUp(BigInt(totalCents) * BigInt(depositPercent), 100n));

  return { lineTotals, subtotalCents, discountCents, totalCents, depositCents };
}
