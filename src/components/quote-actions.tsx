"use client";

import { DeleteForm } from "@/components/delete-form";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import { ButtonLink, buttonClass, type ButtonVariant } from "@/components/ui/button";
import { StateForm } from "@/components/ui/state-form";
import { useFormAction } from "@/lib/use-form-action";
import { deleteDraftAction, markPaidAction, sendQuoteAction } from "@/server/actions/quotes";
import type { QuoteActionsView } from "@/server/quote-view";

function WhatsappButton({ url }: { url: string | null }) {
  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
        Enviar pelo WhatsApp
      </a>
    );
  }
  return (
    <span className="inline-flex flex-col">
      <span aria-disabled="true" className={buttonClass("secondary", "cursor-not-allowed opacity-60")}>
        Enviar pelo WhatsApp
      </span>
      <span className="mt-1 text-xs text-slate-500">O cliente não tem WhatsApp cadastrado.</span>
    </span>
  );
}

/**
 * Actions available for the quote's effective status. All of them are in one form, which stays when
 * the status changes and replaces the buttons: the answer of the action is shown in it.
 */
export function QuoteActions({ view }: { view: QuoteActionsView }) {
  const { id, status } = view;
  const [state, action] = useFormAction(
    status === "approved" ? markPaidAction.bind(null, id) : sendQuoteAction.bind(null, id, view.version),
  );
  // A plain link: the router would take the PDF address as the current page and post the next
  // server action to it.
  const pdf = (
    <a href={`/painel/orcamentos/${id}/pdf`} className={buttonClass("secondary")}>
      Baixar PDF
    </a>
  );
  const edit = (label = "Editar") => (
    <ButtonLink href={`/painel/orcamentos/${id}/editar`} variant="secondary">
      {label}
    </ButtonLink>
  );
  const send = (label: string, variant: ButtonVariant = "primary") => (
    <SubmitButton variant={variant} pendingText="Enviando…">
      {label}
    </SubmitButton>
  );

  let actions: React.ReactNode = null;
  switch (status) {
    case "draft":
      actions = (
        <>
          {send("Enviar ao cliente")}
          {edit()}
          {pdf}
        </>
      );
      break;
    case "sent":
    case "viewed":
      actions = (
        <>
          <CopyButton text={view.publicUrl} />
          <WhatsappButton url={view.clientWhatsappUrl} />
          {pdf}
          {edit()}
        </>
      );
      break;
    case "changes_requested":
    case "expired":
      actions = (
        <>
          {edit("Editar e reenviar")}
          {send("Reenviar sem alterações", "secondary")}
          {pdf}
        </>
      );
      break;
    case "approved":
      actions = (
        <>
          <SubmitButton pendingText="Registrando…">Marcar como pago</SubmitButton>
          {pdf}
        </>
      );
      break;
    case "paid":
      actions = pdf;
      break;
  }

  return (
    <div className="flex flex-wrap items-start gap-2">
      <StateForm state={state} action={action} className="contents">
        {actions}
      </StateForm>
      {status === "draft" ? (
        <DeleteForm action={deleteDraftAction.bind(null, id)} id={id} itemName={`orçamento ${view.numberLabel}`} />
      ) : null}
    </div>
  );
}
