import { describe, expect, test } from "vitest";
import { formatDocument, isValidCnpj, isValidCpf, normalizeDocument } from "./documents";

describe("isValidCpf", () => {
  test("accepts CPFs with valid check digits, with or without mask", () => {
    expect(isValidCpf("123.456.789-09")).toBe(true);
    expect(isValidCpf("12345678909")).toBe(true);
    expect(isValidCpf("529.982.247-25")).toBe(true);
  });

  test("rejects wrong check digits, repeated digits and wrong length", () => {
    expect(isValidCpf("12345678900")).toBe(false); // BCB manual format example, invalid DV
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("1234567890")).toBe(false);
    expect(isValidCpf("abc.def.ghi-jk")).toBe(false);
  });
});

describe("isValidCnpj", () => {
  test("accepts numeric CNPJs", () => {
    expect(isValidCnpj("00.038.166/0001-05")).toBe(true); // BCB manual example
  });

  test("accepts alphanumeric CNPJs (new format)", () => {
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true); // BCB manual example
    expect(isValidCnpj("12abc34501de35")).toBe(true);
  });

  test("rejects wrong check digits and repeated characters", () => {
    expect(isValidCnpj("00038166000106")).toBe(false);
    expect(isValidCnpj("11111111111111")).toBe(false);
    expect(isValidCnpj("12ABC34501DE36")).toBe(false);
    expect(isValidCnpj("12ABC34501DEAB")).toBe(false); // check digits must be numeric
  });
});

describe("normalizeDocument", () => {
  test("detects the type and strips the mask", () => {
    expect(normalizeDocument("123.456.789-09")).toEqual({ type: "cpf", value: "12345678909" });
    expect(normalizeDocument("12.abc.345/01de-35")).toEqual({ type: "cnpj", value: "12ABC34501DE35" });
    expect(normalizeDocument("123")).toBeNull();
  });
});

describe("formatDocument", () => {
  test("applies the CPF and CNPJ masks", () => {
    expect(formatDocument("12345678909")).toBe("123.456.789-09");
    expect(formatDocument("00038166000105")).toBe("00.038.166/0001-05");
    expect(formatDocument("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
  });
});
