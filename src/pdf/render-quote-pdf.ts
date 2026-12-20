import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import type { QuoteView } from "@/server/quote-view";
import { QuoteDocument } from "./quote-document";

/** Renders the quote PDF on the server. */
export async function renderQuotePdf(view: QuoteView): Promise<Buffer> {
  // QuoteDocument renders <Document> at its root, which is what renderToBuffer expects.
  const document = createElement(QuoteDocument, { view }) as unknown as ReactElement<DocumentProps>;
  return renderToBuffer(document);
}

/** "0042" → "orcamento-0042.pdf" */
export function quotePdfFilename(numberLabel: string): string {
  return `orcamento-${numberLabel}.pdf`;
}

/** The PDF as a download. Private: it carries client data, so no shared caches and no indexing. */
export function pdfResponse(pdf: Buffer, filename: string): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
