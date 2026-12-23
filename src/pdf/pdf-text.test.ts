import { describe, expect, it } from "vitest";
import { breakLongWord, toPdfText } from "./pdf-text";

describe("toPdfText", () => {
  it("keeps Portuguese text and the punctuation that Helvetica has", () => {
    const text = "Instalação à vista: 2ª via, nº 5 — “ótimo”… • R$\u00a01.234,50 ½ m² 30 °C ± 5% €";
    expect(toPdfText(text)).toBe(text);
  });

  it("writes common symbols with characters that Helvetica has", () => {
    expect(toPdfText("Disjuntor ≥ 10A → cozinha")).toBe("Disjuntor >= 10A -> cozinha");
    expect(toPdfText("≤ 4 Ω, ⌀ 20 mm, 3 × 2,5 − 1, 5 μF")).toBe("<= 4 ohm, Ø 20 mm, 3 × 2,5 - 1, 5 µF");
    expect(toPdfText("tubo 1½″ ou 6′")).toBe("tubo 1½\" ou 6'");
  });

  it("drops emoji and other scripts without leaving holes, and keeps the line breaks", () => {
    expect(toPdfText("✅ Garantia 👨‍👩‍👧 de 90 dias ⚡️\nSem peças 🔌")).toBe("Garantia de 90 dias\nSem peças");
    expect(toPdfText("Material:\n\n• fio 🧵\n  - tomada")).toBe("Material:\n\n• fio\n  - tomada");
  });

  it("keeps the base letter when only the accent is missing, and composes accents typed apart", () => {
    expect(toPdfText("Łukasz Şahin Dvořák")).toBe("Lukasz Sahin Dvorák");
    expect(toPdfText("Joa\u0303o Conceic\u0327a\u0303o")).toBe("João Conceição");
  });
});

describe("breakLongWord", () => {
  it("never cuts a normal word and cuts only what would not fit a line", () => {
    expect(breakLongWord("impermeabilização")).toEqual(["impermeabilização"]);
    const parts = breakLongWord("a".repeat(100));
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join("")).toBe("a".repeat(100));
  });
});
