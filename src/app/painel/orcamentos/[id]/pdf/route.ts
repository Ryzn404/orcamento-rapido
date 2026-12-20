import { getDb } from "@/db/client";
import { getAppUrl } from "@/lib/app-url";
import { pdfResponse, quotePdfFilename, renderQuotePdf } from "@/pdf/render-quote-pdf";
import { buildQuoteView } from "@/server/quote-view";
import { getQuoteForOwner } from "@/server/repositories/quotes";
import { requireUser } from "@/server/session";

/** The owner downloads the PDF in any status, drafts included. */
export async function GET(_request: Request, ctx: RouteContext<"/painel/orcamentos/[id]/pdf">) {
  const user = await requireUser();
  const { id } = await ctx.params;
  const quote = await getQuoteForOwner(getDb(), user.id, id);
  if (!quote) return new Response("Orçamento não encontrado.", { status: 404 });
  const view = buildQuoteView(quote, new Date(), await getAppUrl());
  return pdfResponse(await renderQuotePdf(view), quotePdfFilename(view.numberLabel));
}
