"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FormState } from "@/lib/form";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Where the keyboard can go when an item of a list is deleted: the next ones, the ones before, then the title. */
function besideRow(row: Element): HTMLElement[] {
  const rows = [...(row.parentElement?.children ?? [])];
  const at = rows.indexOf(row);
  return [...rows.slice(at + 1), ...rows.slice(0, at).reverse()]
    .map((item) => item.querySelector<HTMLElement>("a, button"))
    .concat(row.closest("main")?.querySelector("h1") ?? null)
    .filter((target) => !!target);
}

/**
 * "Excluir" button that asks for confirmation before submitting the delete action. The question takes
 * a row of its own in the parent (flex-wrap or grid), so nothing moves under the pointer.
 */
export function DeleteForm({ action, id, itemName }: { action: FormAction; id: string; itemName: string }) {
  const [confirming, setConfirming] = useState(false);
  const [dismissed, setDismissed] = useState<FormState | null>(null);
  const question = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);

  const [state, formAction] = useFormAction(async (previous, formData) => {
    const row = opener.current?.closest("li");
    const beside = row ? besideRow(row) : [];
    const answer = await action(previous, formData);
    if (row && !answer.message) {
      asked.current = false; // the row is about to go away, with the focus in it
      beside.find((target) => target.isConnected && !target.closest("[inert]"))?.focus({ preventScroll: true });
      row.setAttribute("inert", ""); // still on the screen until the new list arrives: the next deletion skips it
    }
    return answer;
  });

  // The focused button is disabled or goes away when the question opens or closes, so the focus moves along.
  useLayoutEffect(() => {
    if (asked.current === confirming) return;
    asked.current = confirming;
    const target = confirming ? question.current : opener.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "nearest" });
  }, [confirming]);

  // Next keeps a visited page mounted: leaving it closes the question and drops the old error.
  useLayoutEffect(
    () => () => {
      setConfirming(false);
      setDismissed(state);
    },
    [state],
  );

  useLayoutEffect(
    () => () => {
      asked.current = false;
    },
    [],
  );

  return (
    <>
      <Button
        ref={opener}
        variant="danger"
        disabled={confirming}
        onClick={() => setConfirming(true)}
        aria-label={`Excluir ${itemName}`}
      >
        Excluir
      </Button>
      {confirming ? (
        <form
          ref={question}
          tabIndex={-1}
          action={formAction}
          className="col-span-full flex min-w-0 basis-full scroll-my-4 flex-wrap items-center gap-2 justify-self-end"
          role="group"
          aria-label={`Confirmar exclusão de ${itemName}`}
          onClickCapture={(event) => {
            // The second click of a double click on "Excluir", if the page scrolled in between.
            if (event.detail > 1) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          <input type="hidden" name="id" value={id} />
          {/* min-w-0, here and on the form: Safari sizes them by the longest word, wrap-anywhere or not */}
          <span className="min-w-0 wrap-anywhere text-sm text-slate-700">Excluir “{itemName}”?</span>
          <SubmitButton variant="danger" pendingText="Excluindo…">
            Confirmar exclusão
          </SubmitButton>
          <Button variant="ghost" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </form>
      ) : null}
      {state.message && state !== dismissed ? (
        <Alert tone="error" className="col-span-full basis-full">
          {state.message}
        </Alert>
      ) : null}
    </>
  );
}
