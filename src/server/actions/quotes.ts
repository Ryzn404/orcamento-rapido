"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { QuoteTransitionError } from "@/domain/quote-status";
import { quoteFormSchema } from "@/domain/schemas";
import { fieldErrors, type FormState } from "@/lib/form";
import { NotFoundError } from "@/server/errors";
import { getProfile } from "@/server/repositories/profiles";
import { createQuote, deleteDraft, markQuotePaid, sendQuote, updateQuote } from "@/server/repositories/quotes";
import { requireUser } from "@/server/session";

function actionErrorMessage(error: unknown): string {
  if (error instanceof QuoteTransitionError) return error.message;
  if (error instanceof NotFoundError) return "Orçamento ou cliente não encontrado.";
  console.error(error);
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

function readPayload(formData: FormData): unknown {
  const raw = formData.get("payload");
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function revalidateQuote(quoteId: string) {
  revalidatePath("/painel");
  revalidatePath(`/painel/orcamentos/${quoteId}`);
}

/**
 * Creates (quoteId null) or updates a quote. The form posts its state as JSON in "payload";
 * totals are always recalculated on the server from the validated items.
 */
export async function saveQuote(quoteId: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = quoteFormSchema.safeParse(readPayload(formData));
  if (!parsed.success) {
    return { message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error) };
  }

  const db = getDb();
  const now = new Date();
  let savedId: string;
  try {
    if (quoteId) {
      savedId = (await updateQuote(db, user.id, quoteId, parsed.data, now)).id;
    } else {
      if (!(await getProfile(db, user.id))) {
        return { message: "Complete seu perfil antes de criar orçamentos." };
      }
      savedId = (await createQuote(db, user.id, parsed.data, now)).id;
    }
  } catch (error) {
    return { message: actionErrorMessage(error) };
  }

  revalidateQuote(savedId);
  redirect(`/painel/orcamentos/${savedId}`);
}

/** Draft, changes requested or expired → sent, with a new validity. */
export async function sendQuoteAction(quoteId: string): Promise<FormState> {
  const user = await requireUser();
  try {
    await sendQuote(getDb(), user.id, quoteId, new Date());
  } catch (error) {
    return { message: actionErrorMessage(error) };
  }
  revalidateQuote(quoteId);
  return { success: "Orçamento enviado. Agora mande o link para o cliente." };
}

export async function markPaidAction(quoteId: string): Promise<FormState> {
  const user = await requireUser();
  try {
    await markQuotePaid(getDb(), user.id, quoteId, new Date());
  } catch (error) {
    return { message: actionErrorMessage(error) };
  }
  revalidateQuote(quoteId);
  return { success: "Pagamento registrado." };
}

export async function deleteDraftAction(quoteId: string): Promise<FormState> {
  const user = await requireUser();
  try {
    await deleteDraft(getDb(), user.id, quoteId);
  } catch (error) {
    return { message: actionErrorMessage(error) };
  }
  revalidatePath("/painel");
  redirect("/painel");
}
