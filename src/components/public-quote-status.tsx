import type { ReactNode } from "react";
import { AnswerSection } from "@/components/answer-section";
import { ApproveForm } from "@/components/approve-form";
import { ChangesForm } from "@/components/changes-form";
import { PixPanel } from "@/components/pix-panel";
import { RecordView } from "@/components/record-view";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateBR } from "@/domain/dates";
import type { FormAction } from "@/lib/use-form-action";
import type { QuoteView } from "@/server/quote-view";

function Whatsapp({ url, children }: { url: string | null; children: ReactNode }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "mt-3 wrap-anywhere")}>
      {children}
    </a>
  );
}

type PublicQuoteStatusProps = {
  view: QuoteView;
  token: string;
  qrSrc: string | null;
  approve: FormAction;
  requestChanges: FormAction;
};

function Status({ view, token, qrSrc, approve, requestChanges }: PublicQuoteStatusProps) {
  switch (view.status) {
    case "sent":
    case "viewed":
      return (
        <>
          {view.status === "sent" ? <RecordView token={token} version={view.sentAt?.getTime() ?? 0} /> : null}
          <Card className="p-5">
            <ApproveForm action={approve} />
          </Card>
          <details className="group rounded-xl bg-white ring-1 ring-slate-200">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
              Pedir ajuste
              <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 text-slate-500 transition-transform group-open:rotate-180">
                <path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="px-5 pb-5">
              <ChangesForm action={requestChanges} />
            </div>
          </details>
        </>
      );
    case "approved":
      return (
        <>
          <Alert tone="success">
            Orçamento aprovado por {view.approvedByName} em {view.approvedAt ? formatDateBR(view.approvedAt) : ""}.
          </Alert>
          {view.depositPix && qrSrc ? (
            <PixPanel
              payload={view.depositPix.payload}
              amountCents={view.depositPix.amountCents}
              qrSrc={qrSrc}
              businessName={view.provider.businessName}
            />
          ) : (
            <p className="text-sm text-slate-700">
              {view.totalCents > 0
                ? "O prestador vai entrar em contato para combinar o pagamento."
                : "O prestador vai entrar em contato com você."}
            </p>
          )}
        </>
      );
    case "changes_requested":
      return (
        <Alert tone="info">
          <p className="font-semibold">
            Você pediu um ajuste em {view.changesRequestedAt ? formatDateBR(view.changesRequestedAt) : ""}.
          </p>
          <p className="mt-1 whitespace-pre-line">{view.changesRequestMessage}</p>
          <p className="mt-2">O prestador vai revisar e reenviar o orçamento.</p>
        </Alert>
      );
    case "expired":
      return (
        <Alert tone="warning">
          <p className="font-semibold">Este orçamento expirou em {view.expiresAt ? formatDateBR(view.expiresAt) : ""}.</p>
          <Whatsapp url={view.provider.whatsappUrl}>Falar com {view.provider.businessName} no WhatsApp</Whatsapp>
        </Alert>
      );
    case "paid":
      return (
        <Alert tone="success">
          Pagamento confirmado pelo prestador em {view.paidAt ? formatDateBR(view.paidAt) : ""}. Obrigado!
        </Alert>
      );
    default:
      return null;
  }
}

export function PublicQuoteStatus(props: PublicQuoteStatusProps) {
  const { status } = props.view;
  return (
    <AnswerSection open={status === "sent" || status === "viewed"}>
      <Status {...props} />
    </AnswerSection>
  );
}
