import { describe, expect, test } from "vitest";
import {
  centsToInput,
  formatBRL,
  formatPercent,
  formatQuantity,
  lineTotalCents,
  parseBRL,
  parsePercent,
  parseQuantity,
} from "./money";

describe("formatBRL", () => {
  test("formats cents as Brazilian reais", () => {
    expect(formatBRL(123456)).toBe("R$\u00a01.234,56");
    expect(formatBRL(0)).toBe("R$\u00a00,00");
    expect(formatBRL(5)).toBe("R$\u00a00,05");
  });
});

describe("parseBRL", () => {
  test("reads the Brazilian format with comma as decimal separator", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("1234,5")).toBe(123450);
    expect(parseBRL("0,99")).toBe(99);
    expect(parseBRL("1.234.567,89")).toBe(123456789);
  });

  test("accepts the currency symbol and surrounding spaces", () => {
    expect(parseBRL("R$ 10")).toBe(1000);
    expect(parseBRL("  R$\u00a01.500,00 ")).toBe(150000);
  });

  test("treats a dot followed by 1 or 2 final digits as decimal point", () => {
    expect(parseBRL("10.50")).toBe(1050);
    expect(parseBRL("10.5")).toBe(1050);
  });

  test("treats a dot followed by 3 digits as thousands separator", () => {
    expect(parseBRL("1.234")).toBe(123400);
  });

  test("does not read a group that starts with zero as thousands", () => {
    expect(parseBRL("0.500")).toBeNull(); // three decimals are too many for reais
    expect(parseBRL("0.500,00")).toBeNull();
    expect(parseBRL("0.50")).toBe(50);
  });

  test("rejects garbage, negatives and ambiguous input", () => {
    for (const bad of ["", "   ", "abc", "1,2,3", "-5", "1,234", "R$", "12a", "1..2"]) {
      expect(parseBRL(bad), bad).toBeNull();
    }
  });
});

describe("parseQuantity", () => {
  test("returns thousandths of a unit", () => {
    expect(parseQuantity("2")).toBe(2000);
    expect(parseQuantity("1,5")).toBe(1500);
    expect(parseQuantity("0,333")).toBe(333);
    expect(parseQuantity("1.000")).toBe(1000000);
  });

  test("a dot after a leading zero is a decimal point, never a thousands separator", () => {
    expect(parseQuantity("0.500")).toBe(500);
    expect(parseQuantity("0.125")).toBe(125);
    expect(parseQuantity("0.5")).toBe(500);
    expect(parseQuantity("0.0005")).toBeNull();
  });

  test("rejects more than 3 decimals and garbage", () => {
    expect(parseQuantity("0,0001")).toBeNull();
    expect(parseQuantity("")).toBeNull();
    expect(parseQuantity("dois")).toBeNull();
    expect(parseQuantity("-1")).toBeNull();
  });
});

describe("formatQuantity", () => {
  test("formats thousandths without trailing zeros", () => {
    expect(formatQuantity(1500)).toBe("1,5");
    expect(formatQuantity(2000)).toBe("2");
    expect(formatQuantity(333)).toBe("0,333");
    expect(formatQuantity(1250000)).toBe("1.250");
  });
});

describe("parsePercent / formatPercent", () => {
  test("percent is stored in basis points", () => {
    expect(parsePercent("12,5")).toBe(1250);
    expect(parsePercent("10")).toBe(1000);
    expect(parsePercent("100")).toBe(10000);
    expect(parsePercent("0")).toBe(0);
  });

  test("rejects values above 100% or with more than 2 decimals", () => {
    expect(parsePercent("100,01")).toBeNull();
    expect(parsePercent("1,234")).toBeNull();
    expect(parsePercent("abc")).toBeNull();
  });

  test("formats basis points", () => {
    expect(formatPercent(1250)).toBe("12,5%");
    expect(formatPercent(1000)).toBe("10%");
  });
});

describe("lineTotalCents", () => {
  test("multiplies quantity by unit price rounding half up", () => {
    expect(lineTotalCents(1500, 1850)).toBe(2775);
    expect(lineTotalCents(333, 100)).toBe(33);
    expect(lineTotalCents(1005, 199)).toBe(200); // 199,995 -> 200
    expect(lineTotalCents(2000, 8500)).toBe(17000);
  });

  test("stays exact where floating point would be off by one cent", () => {
    // Math.round(99999501 * 99999999 / 1000) gives 9999950000001: the product
    // is beyond 2^53 and the double rounds it. Integer math gives the right value.
    expect(lineTotalCents(99_999_501, 99_999_999)).toBe(9_999_950_000_000);
  });
});

describe("centsToInput", () => {
  test("writes cents as a pt-BR form value without thousands separators", () => {
    expect(centsToInput(8500)).toBe("85,00");
    expect(centsToInput(5)).toBe("0,05");
    expect(centsToInput(0)).toBe("0,00");
    expect(centsToInput(123456789)).toBe("1234567,89");
  });

  test("round-trips through parseBRL", () => {
    for (const cents of [1, 99, 1850, 100000, 9_999_950_000_000]) {
      expect(parseBRL(centsToInput(cents))).toBe(cents);
    }
  });
});
