"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState } from "react";
import { initialFormState, type FormState } from "./form";

export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

const NOT_DONE =
  "Não foi possível concluir. Verifique sua conexão e tente de novo. Se continuar, recarregue a página.";

/**
 * useActionState for every form of the app. When the request fails (no signal, server error) React
 * replaces the page with the error screen and what was typed is lost: here it becomes a message.
 *
 * Bind the action in the page, never in the component that calls this. When a form is sent before the
 * JavaScript loads, the server waits for the bound values: new ones at each try would never be ready.
 */
export function useFormAction(action: FormAction) {
  async function answer(state: FormState, formData: FormData): Promise<FormState> {
    try {
      return await action(state, formData);
    } catch (error) {
      unstable_rethrow(error); // redirect() and notFound() also arrive as errors
      return { message: NOT_DONE, values: state.values };
    }
  }
  // The server needs the action itself, to write a form that works before the JavaScript loads.
  return useActionState(typeof window === "undefined" ? action : answer, initialFormState);
}
