import { describe, expect, test } from "vitest";
import { buildStaticPixPayload, parseEmv, pixTxid, toEmvText } from "./br-code";
import { crc16Hex } from "./crc16";

// Banco Central do Brasil, "Manual de Padrões para Iniciação do Pix" v2.11.0, §2.6.3
// (static QR Code: random key, "Fulano de Tal", BRASILIA, no amount, txid "***").
const OFFICIAL_EXAMPLE =
  "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";

describe("crc16Hex", () => {
  test("matches the CRC-16/CCITT-FALSE check value", () => {
    expect(crc16Hex("123456789")).toBe("29B1");
  });

  test("matches the CRC of the BCB manual example (computed over the payload including '6304')", () => {
    expect(crc16Hex(OFFICIAL_EXAMPLE.slice(0, -4))).toBe("1D3D");
  });

  test("always returns 4 uppercase hex digits", () => {
    expect(crc16Hex("")).toBe("FFFF");
    expect(crc16Hex("A")).toMatch(/^[0-9A-F]{4}$/);
  });
});

describe("buildStaticPixPayload", () => {
  test("reproduces the BCB manual example byte for byte", () => {
    expect(
      buildStaticPixPayload({
        key: "123e4567-e12b-12d1-a456-426655440000",
        merchantName: "Fulano de Tal",
        merchantCity: "BRASILIA",
      }),
    ).toBe(OFFICIAL_EXAMPLE);
  });

  test("includes amount and txid, and sanitizes name and city to ASCII within the EMV limits", () => {
    const payload = buildStaticPixPayload({
      key: "+5561912345678",
      merchantName: "José da Silva Instalações Elétricas Ltda",
      merchantCity: "São José dos Campos",
      amountCents: 150000,
      txid: "ORC000042",
    });
    const fields = parseEmv(payload);
    expect(fields.get("00")).toBe("01");
    expect(parseEmv(fields.get("26")!).get("01")).toBe("+5561912345678");
    expect(fields.get("54")).toBe("1500.00");
    expect(fields.get("59")).toBe("Jose da Silva Instalacoes");
    expect(fields.get("60")).toBe("Sao Jose dos Ca");
    expect(parseEmv(fields.get("62")!).get("05")).toBe("ORC000042");
    expect(crc16Hex(payload.slice(0, -4))).toBe(payload.slice(-4));
  });

  test("formats small amounts with two decimals", () => {
    const payload = buildStaticPixPayload({ key: "a@b.co", merchantName: "A", merchantCity: "B", amountCents: 5 });
    expect(parseEmv(payload).get("54")).toBe("0.05");
  });

  test("adds the description (infoAdicional) only up to the 99-character template limit", () => {
    const key = "123e4567-e12b-12d1-a456-426655440000";
    const payload = buildStaticPixPayload({
      key,
      merchantName: "A",
      merchantCity: "B",
      description: "Sinal do orçamento 0042 ".repeat(5),
    });
    const template = parseEmv(payload).get("26")!;
    expect(template.length).toBeLessThanOrEqual(99);
    const info = parseEmv(template).get("02")!;
    expect(info.startsWith("Sinal do orcamento 0042")).toBe(true);
  });

  test("rejects a txid with characters outside [A-Za-z0-9] or longer than 25", () => {
    expect(() => buildStaticPixPayload({ key: "x", merchantName: "A", merchantCity: "B", txid: "ORC-42" })).toThrow();
    expect(() =>
      buildStaticPixPayload({ key: "x", merchantName: "A", merchantCity: "B", txid: "A".repeat(26) }),
    ).toThrow();
  });
});

describe("amount limit", () => {
  const input = { key: "a@b.co", merchantName: "A", merchantCity: "B" };

  test("field 54 takes up to 13 characters and a bigger amount is refused", () => {
    const payload = buildStaticPixPayload({ ...input, amountCents: 999_999_999_999 });
    expect(parseEmv(payload).get("54")).toBe("9999999999.99");
    expect(() => buildStaticPixPayload({ ...input, amountCents: 1_000_000_000_000 })).toThrow(RangeError);
  });
});

describe("parseEmv", () => {
  test("reads the top-level fields of the official example", () => {
    const fields = parseEmv(OFFICIAL_EXAMPLE);
    expect(fields.get("59")).toBe("Fulano de Tal");
    expect(fields.get("63")).toBe("1D3D");
    expect(parseEmv(fields.get("26")!).get("00")).toBe("br.gov.bcb.pix");
  });

  test("throws on truncated input", () => {
    expect(() => parseEmv("000201265")).toThrow();
  });
});

describe("helpers", () => {
  test("pixTxid derives the txid from the quote number", () => {
    expect(pixTxid(42)).toBe("ORC000042");
  });

  test("toEmvText removes accents, keeps printable ASCII and trims after cutting", () => {
    expect(toEmvText("Ação & Cia.", 25)).toBe("Acao & Cia.");
    expect(toEmvText("São José dos Campos", 15)).toBe("Sao Jose dos Ca");
    expect(toEmvText("Instalações  ", 13)).toBe("Instalacoes");
  });
});
