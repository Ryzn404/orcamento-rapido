import { inflateSync } from "node:zlib";

/** The text of each page of a PDF made with the built-in fonts, one string per line of text. */
export function pdfPages(pdf: Buffer): string[][] {
  const pages: string[][] = [];
  for (const [, body] of pdf.toString("latin1").matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let content: string;
    try {
      content = inflateSync(Buffer.from(body, "latin1")).toString("latin1");
    } catch {
      continue; // not a compressed content stream
    }
    const lines = [...content.matchAll(/\[([^\]]*)\] TJ/g)].map(([, glyphs]) => {
      const hex = [...glyphs.matchAll(/<([0-9a-f]*)>/gi)].map(([, codes]) => codes).join("");
      return Buffer.from(hex, "hex").toString("latin1");
    });
    if (lines.length > 0) pages.push(lines);
  }
  return pages;
}
