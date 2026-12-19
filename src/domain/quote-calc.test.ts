import { describe, expect, test } from "vitest";
import { calcQuoteTotals } from "./quote-calc";

const items = [
  { quantityMilli: 2000, unitPriceCents: 8500 },
  { quantityMilli: 1500, unitPriceCents: 1850 },
];

describe("calcQuoteTotals", () => {
  test("applies a percentage discount and the deposit percentage", () => {
    expect(
      calcQuoteTotals({ items, discount: { type: "percent", basisPoints: 1000 }, depositPercent: 30 }),
    ).toEqual({
      lineTotals: [17000, 2775],
      subtotalCents: 19775,
      discountCents: 1978,
      totalCents: 17797,
      depositCents: 5339,
    });
  });

  test("applies a fixed discount", () => {
    const totals = calcQuoteTotals({ items, discount: { type: "amount", cents: 5000 }, depositPercent: 50 });
    expect(totals.totalCents).toBe(14775);
    expect(totals.depositCents).toBe(7388);
  });

  test("never lets the discount exceed the subtotal", () => {
    expect(
      calcQuoteTotals({ items, discount: { type: "amount", cents: 999999 }, depositPercent: 30 }),
    ).toMatchObject({ discountCents: 19775, totalCents: 0, depositCents: 0 });
  });

  test("works without items or discount", () => {
    expect(calcQuoteTotals({ items: [], discount: null, depositPercent: 0 })).toEqual({
      lineTotals: [],
      subtotalCents: 0,
      discountCents: 0,
      totalCents: 0,
      depositCents: 0,
    });
  });

  test("full deposit equals the total", () => {
    expect(calcQuoteTotals({ items, discount: null, depositPercent: 100 }).depositCents).toBe(19775);
  });
});
