import { getDb } from "@/db/client";
import { getAppUrl } from "@/lib/app-url";
import { pdfResponse, quotePdfFilename, renderQuotePdf } from "@/pdf/render-quote-pdf";
import { buildQuoteView, publicQuoteView } from "@/server/quote-view";
import { getQuoteByToken } from "@/server/repositories/quotes";

/** Anyone with the link downloads the PDF, except for drafts (getQuoteByToken skips them). */
export async function GET(_request: Request, ctx: RouteContext<"/o/[token]/pdf">) {
  const { token } = await ctx.params;
  const quote = await getQuoteByToken(getDb(), token);
  if (!quote) return new Response("Orçamento não encontrado.", { status: 404 });
  const view = publicQuoteView(buildQuoteView(quote, new Date(), await getAppUrl()));
  return pdfResponse(await renderQuotePdf(view), quotePdfFilename(view.numberLabel));
}
