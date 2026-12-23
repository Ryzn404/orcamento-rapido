/**
 * Money helpers. Every amount is an integer number of cents (centavos);
 * quantities are integer thousandths of a unit; percentages are integer
 * basis points (1% = 100). Floating point is only used to *display* values.
 */

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/**
 * Reads a non-negative decimal typed the Brazilian way and returns it scaled
 * by 10^decimals as an integer, or null when the text is not a number.
 *
 * - With a comma, the comma is the decimal separator and dots group thousands.
 * - Without a comma, a single dot followed by 1–2 final digits is a decimal
 *   point ("10.50"); dots followed by groups of 3 digits group thousands ("1.234").
 * - No thousands group starts with zero, so "0.500" is half a unit, not 500.
 */
function parseDecimal(input: string, maxDecimals: number): number | null {
  const text = input.replace(/R\$/g, "").replace(/[\s\u00a0]/g, "");
  if (text === "") return null;

  let intPart: string;
  let fracPart = "";

  const thousands = /^[1-9]\d{0,2}(\.\d{3})+$/;
  if (text.includes(",")) {
    const parts = text.split(",");
    if (parts.length !== 2) return null;
    [intPart, fracPart] = parts;
    if (intPart.includes(".")) {
      if (!thousands.test(intPart)) return null;
      intPart = intPart.replace(/\./g, "");
    }
  } else if (/^(\d+\.\d{1,2}|0+\.\d+)$/.test(text)) {
    [intPart, fracPart] = text.split(".");
  } else if (thousands.test(text)) {
    intPart = text.replace(/\./g, "");
  } else {
    intPart = text;
  }

  if (!/^\d+$/.test(intPart) || !/^\d*$/.test(fracPart)) return null;
  if (fracPart.length > maxDecimals) return null;

  const scaled = BigInt(intPart + fracPart.padEnd(maxDecimals, "0"));
  if (scaled > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(scaled);
}

/** "1.234,56" → 123456 (cents). */
export function parseBRL(input: string): number | null {
  return parseDecimal(input, 2);
}

/** "1,5" → 1500 (thousandths of a unit). */
export function parseQuantity(input: string): number | null {
  return parseDecimal(input, 3);
}

/** "12,5" → 1250 (basis points), from 0 to 100%. */
export function parsePercent(input: string): number | null {
  const value = parseDecimal(input.replace(/%/g, ""), 2);
  if (value === null || value > 10000) return null;
  return value;
}

function formatScaled(value: number, decimals: number): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value / 10 ** decimals);
}

/** 1500 → "1,5" */
export function formatQuantity(milli: number): string {
  return formatScaled(milli, 3);
}

/** 1250 → "12,5%" */
export function formatPercent(basisPoints: number): string {
  return `${formatScaled(basisPoints, 2)}%`;
}

/** Integer division rounding half up, for non-negative values. */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** quantity (thousandths) × unit price (cents), rounded half up to the cent. */
export function lineTotalCents(quantityMilli: number, unitPriceCents: number): number {
  return Number(divRoundHalfUp(BigInt(quantityMilli) * BigInt(unitPriceCents), 1000n));
}

/** 8500 → "85,00": cents as typed in a pt-BR form field (no thousands separator, integer-only). */
export function centsToInput(cents: number): string {
  const digits = String(Math.trunc(Math.abs(cents))).padStart(3, "0");
  return `${cents < 0 ? "-" : ""}${digits.slice(0, -2)},${digits.slice(-2)}`;
}
