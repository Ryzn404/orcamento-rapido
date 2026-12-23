import { describe, expect, test } from "vitest";
import { normalizePixKey } from "./pix-key";

describe("normalizePixKey", () => {
  test("CPF keys keep only digits", () => {
    expect(normalizePixKey("cpf", "123.456.789-09")).toEqual({ ok: true, key: "12345678909" });
    expect(normalizePixKey("cpf", "12345678900").ok).toBe(false);
  });

  test("CNPJ keys are uppercased without mask (alphanumeric allowed)", () => {
    expect(normalizePixKey("cnpj", "12.abc.345/01de-35")).toEqual({ ok: true, key: "12ABC34501DE35" });
    expect(normalizePixKey("cnpj", "00.038.166/0001-06").ok).toBe(false);
  });

  test("e-mail keys are trimmed and lowercased", () => {
    expect(normalizePixKey("email", " Fulano@Example.com ")).toEqual({ ok: true, key: "fulano@example.com" });
    expect(normalizePixKey("email", "fulano@").ok).toBe(false);
    expect(normalizePixKey("email", `${"a".repeat(70)}@example.com`).ok).toBe(false); // > 77 chars
  });

  test("e-mail keys only accept the characters a Pix key can have", () => {
    for (const bad of ["joão@exemplo.com.br", "joao@exemplô.com.br", "a b@exemplo.com", "joao@exemplo", "joao@-exemplo.com", "😀@exemplo.com"]) {
      expect(normalizePixKey("email", bad), bad).toEqual({ ok: false, error: "E-mail inválido." });
    }
    expect(normalizePixKey("email", "maria.silva+pix@sub.exemplo.com.br").ok).toBe(true);
  });

  test("phone keys use the +55 international format and must be mobile", () => {
    expect(normalizePixKey("phone", "(61) 91234-5678")).toEqual({ ok: true, key: "+5561912345678" });
    expect(normalizePixKey("phone", "+55 61 91234-5678")).toEqual({ ok: true, key: "+5561912345678" });
    expect(normalizePixKey("phone", "(61) 3123-4567").ok).toBe(false);
  });

  test("random keys (EVP) are lowercase UUIDs", () => {
    expect(normalizePixKey("evp", "123E4567-E12B-12D1-A456-426655440000")).toEqual({
      ok: true,
      key: "123e4567-e12b-12d1-a456-426655440000",
    });
    expect(normalizePixKey("evp", "123e4567e12b12d1a456426655440000").ok).toBe(false);
  });

  test("errors carry a message in Portuguese", () => {
    const result = normalizePixKey("cpf", "000");
    expect(result).toEqual({ ok: false, error: "CPF inválido." });
  });
});
