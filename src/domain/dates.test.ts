import { describe, expect, test } from "vitest";
import { endOfDayInZone, formatDateBR, formatDateTimeBR, monthNameBR, monthRange } from "./dates";

describe("formatDateBR", () => {
  test("formats in the America/Sao_Paulo time zone", () => {
    expect(formatDateBR(new Date("2027-01-04T02:59:59.999Z"))).toBe("03/01/2027");
    expect(formatDateBR(new Date("2026-12-19T15:00:00Z"))).toBe("19/12/2026");
  });
});

describe("formatDateTimeBR", () => {
  test("formats date and time in São Paulo", () => {
    expect(formatDateTimeBR(new Date("2026-12-19T15:05:00Z"))).toBe("19/12/2026 às 12:05");
  });
});

describe("endOfDayInZone", () => {
  test("returns the last millisecond of the São Paulo day, optionally days later", () => {
    const noon = new Date("2026-12-19T15:00:00Z");
    expect(endOfDayInZone(noon).toISOString()).toBe("2026-12-20T02:59:59.999Z");
    expect(endOfDayInZone(noon, 15).toISOString()).toBe("2027-01-04T02:59:59.999Z");
  });

  test("uses the local date, not the UTC date", () => {
    // 01:00 UTC on Dec 20 is still Dec 19 (22:00) in São Paulo
    expect(endOfDayInZone(new Date("2026-12-20T01:00:00Z")).toISOString()).toBe("2026-12-20T02:59:59.999Z");
  });
});

describe("monthRange", () => {
  test("returns the São Paulo month with an exclusive end", () => {
    expect(monthRange(new Date("2026-12-19T15:00:00Z"))).toEqual({
      start: new Date("2026-12-01T03:00:00.000Z"),
      end: new Date("2027-01-01T03:00:00.000Z"),
    });
  });

  test("Dec 31 at 22:00 in São Paulo still belongs to December", () => {
    expect(monthRange(new Date("2027-01-01T01:00:00Z")).start.toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });
});

describe("monthNameBR", () => {
  test("returns the month name in Portuguese", () => {
    expect(monthNameBR(new Date("2026-12-19T15:00:00Z"))).toBe("dezembro");
  });
});
