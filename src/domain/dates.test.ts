import { describe, expect, test } from "vitest";
import { formatDateBR } from "./dates";

describe("formatDateBR", () => {
  test("formats in the America/Sao_Paulo time zone", () => {
    expect(formatDateBR(new Date("2027-01-04T02:59:59.999Z"))).toBe("03/01/2027");
    expect(formatDateBR(new Date("2026-12-19T15:00:00Z"))).toBe("19/12/2026");
  });
});
