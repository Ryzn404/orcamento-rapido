"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { QuoteTransitionError } from "@/domain/quote-status";
import { approveSchema, changesSchema } from "@/domain/schemas";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { NotFoundError } from "@/server/errors";
import { approveByToken, recordViewByToken, requestChangesByToken } from "@/server/repositories/quotes";
import { getCurrentUser } from "@/server/session";

function publicErrorMessage(error: unknown): string {
  if (error instanceof QuoteTransitionError) return error.message;
  if (error instanceof NotFoundError) return "Orçamento não encontrado.";
  console.error(error);
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

/** A refused answer also refreshes the page: new values, the answer that counted or the expiry notice. */
function refusedAnswer(error: unknown, token: string, values: FormState["values"]): FormState {
  if (error instanceof QuoteTransitionError) revalidatePath(`/o/${token}`);
  return { message: publicErrorMessage(error), values };
}

/**
 * Called by <RecordView> from the browser, never during the server render, so link previews
 * (WhatsApp fetches the URL) do not count as a view. The logged-in owner does not count either.
 * `seenSentAt`: send date (ms) of the version on the client's screen.
 */
export async function recordQuoteView(token: string, seenSentAt: number): Promise<void> {
  const viewer = await getCurrentUser();
  await recordViewByToken(getDb(), token, new Date(), viewer?.id ?? null, new Date(seenSentAt));
}

/** `seenSentAt`: send date (ms) of the version on the client's screen. */
export async function approveQuoteAction(
  token: string,
  seenSentAt: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData, ["name"]);
  const parsed = approveSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await approveByToken(getDb(), token, parsed.data.name, new Date(), new Date(seenSentAt));
  } catch (error) {
    return refusedAnswer(error, token, values);
  }
  revalidatePath(`/o/${token}`);
  return { success: "Orçamento aprovado. Obrigado!" };
}

/** `seenSentAt`: send date (ms) of the version on the client's screen. */
export async function requestChangesAction(
  token: string,
  seenSentAt: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData, ["message"]);
  const parsed = changesSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await requestChangesByToken(getDb(), token, parsed.data.message, new Date(), new Date(seenSentAt));
  } catch (error) {
    return refusedAnswer(error, token, values);
  }
  revalidatePath(`/o/${token}`);
  return { success: "Pedido de ajuste enviado ao prestador." };
}
