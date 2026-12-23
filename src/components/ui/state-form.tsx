"use client";

import { Fragment, startTransition, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import type { FormState } from "@/lib/form";
import { Alert } from "./alert";

const FIRST_TO_FIX = '[aria-invalid="true"], [data-field-error]';

/**
 * The <form> of every useActionState in the app, with the answer of the action on top.
 *
 * - The action runs from onSubmit, because React resets a form that runs its own `action`: selects go
 *   back to the first option and files are lost. `action` still works before the JavaScript loads.
 * - After an error the focus goes to the first field to fix, which on a phone may be far above.
 * - After a success the fields are built again from the values that the server returned.
 * - Next keeps a page that was visited mounted, so the success message is dropped when it is left.
 */
export function StateForm({
  state,
  action,
  children,
  ...props
}: Omit<ComponentProps<"form">, "action"> & { state: FormState; action: (formData: FormData) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const handled = useRef(state);
  const [latest, setLatest] = useState(state);
  const [saves, setSaves] = useState(0);
  const [dismissed, setDismissed] = useState<FormState | null>(null);

  if (state !== latest) {
    setLatest(state);
    if (state.success) setSaves(saves + 1);
  }

  useLayoutEffect(() => () => setDismissed(state), [state]);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    const answer = form.current?.querySelector<HTMLElement>("[data-answer]");
    const target = state.fieldErrors ? form.current?.querySelector<HTMLElement>(FIRST_TO_FIX) : null;
    (target ?? answer)?.focus();
  }, [state]);

  return (
    <form
      ref={form}
      action={action}
      noValidate
      {...props}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        props.onSubmit?.(event);
        startTransition(() => action(data));
      }}
    >
      {state.message ? (
        <Alert tone="error" data-answer tabIndex={-1} className="col-span-full w-full scroll-my-24">
          {state.message}
        </Alert>
      ) : null}
      {state.success && state !== dismissed ? (
        <Alert tone="success" data-answer tabIndex={-1} className="col-span-full w-full scroll-my-24">
          {state.success}
        </Alert>
      ) : null}
      <Fragment key={saves}>{children}</Fragment>
    </form>
  );
}
