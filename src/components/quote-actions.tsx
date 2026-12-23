"use client";

import { useActionState } from "react";
import { DeleteForm } from "@/components/delete-form";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonClass, type ButtonVariant } from "@/components/ui/button";
import { initialFormState, type FormState } from "@/lib/form";
import { deleteDraftAction, markPaidAction, sendQuoteAction } from "@/server/actions/quotes";
import type { QuoteActionsView } from "@/server/quote-view";

function ActionForm({
  action,
  children,
  pendingText,
  variant = "primary",
}: {
  action: () => Promise<FormState>;
  children: string;
  pendingText: string;
  variant?: ButtonVariant;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="contents">
      <SubmitButton variant={variant} pendingText={pendingText}>
        {children}
      </SubmitButton>
      {state.message ? (
        <Alert tone="error" className="w-full">
          {state.message}
        </Alert>
      ) : null}
    </form>
  );
}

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

/** Actions available for the quote's effective status. */
export function QuoteActions({ view }: { view: QuoteActionsView }) {
  const id = view.id;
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
    <ActionForm action={sendQuoteAction.bind(null, id, view.version)} pendingText="Enviando…" variant={variant}>
      {label}
    </ActionForm>
  );

  let actions: React.ReactNode = null;
  switch (view.status) {
    case "draft":
      actions = (
        <>
          {send("Enviar ao cliente")}
          {edit()}
          {pdf}
          <DeleteForm
            action={deleteDraftAction.bind(null, id)}
            id={id}
            itemName={`orçamento ${view.numberLabel}`}
          />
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
          <ActionForm action={markPaidAction.bind(null, id)} pendingText="Registrando…">
            Marcar como pago
          </ActionForm>
          {pdf}
        </>
      );
      break;
    case "paid":
      actions = pdf;
      break;
  }

  return <div className="flex flex-wrap items-start gap-2">{actions}</div>;
}
