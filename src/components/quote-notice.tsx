import { Alert } from "@/components/ui/alert";
import { formatDateBR } from "@/domain/dates";
import type { QuoteView } from "@/server/quote-view";

function whatToWaitFor(view: QuoteView): string {
  if (view.totalCents === 0) return "";
  return ` Quando receber o ${view.depositCents > 0 ? "sinal" : "pagamento"}, marque o orçamento como pago.`;
}

/** What the provider has to know or do about the quote, above its actions. */
export function QuoteNotice({ view }: { view: QuoteView }) {
  if (view.status === "changes_requested") {
    return (
      <Alert tone="warning">
        <p className="font-semibold">O cliente pediu um ajuste</p>
        <p className="mt-1 whitespace-pre-line">{view.changesRequestMessage}</p>
      </Alert>
    );
  }
  if (view.status === "expired" && view.expiresAt) {
    return (
      <Alert tone="info">
        Este orçamento expirou em {formatDateBR(view.expiresAt)}. Edite e reenvie para renovar a validade.
      </Alert>
    );
  }
  if (view.status === "approved") {
    return (
      <Alert tone="success">
        Aprovado por {view.approvedByName}.{whatToWaitFor(view)}
      </Alert>
    );
  }
  return null;
}
