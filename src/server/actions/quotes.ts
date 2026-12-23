"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { quoteVersion, QuoteTransitionError, staleEditMessage } from "@/domain/quote-status";
import { quoteFormSchema } from "@/domain/schemas";
import { fieldErrors, type FormState } from "@/lib/form";
import { NotFoundError } from "@/server/errors";
import { getProfile } from "@/server/repositories/profiles";
import {
  createQuote,
  deleteDraft,
  getQuoteForOwner,
  markQuotePaid,
  sendQuote,
  updateQuote,
} from "@/server/repositories/quotes";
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

function isStale(error: unknown): boolean {
  return error instanceof QuoteTransitionError && error.code === "stale";
}

/**
 * The quote changed after the form was opened: say what happened and return the current version, so
 * that saving again is a decision and nothing typed is lost.
 */
async function staleEdit(userId: string, quoteId: string): Promise<FormState> {
  const quote = await getQuoteForOwner(getDb(), userId, quoteId);
  if (!quote) return { message: "Orçamento não encontrado." };
  return { message: staleEditMessage(quote), values: { version: String(quoteVersion(quote)) } };
}

function revalidateQuote(quoteId: string) {
  revalidatePath("/painel");
  revalidatePath(`/painel/orcamentos/${quoteId}`);
}

/**
 * Creates (quoteId null) or updates a quote. The form posts its state as JSON in "payload" and, for
 * an update, the "version" it started from (see quoteVersion). Totals are always recalculated on the
 * server from the validated items.
 */
export async function saveQuote(quoteId: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const version = String(formData.get("version") ?? "");
  const values = { version };
  const parsed = quoteFormSchema.safeParse(readPayload(formData));
  if (!parsed.success) {
    return { message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error), values };
  }

  const db = getDb();
  const now = new Date();
  let savedId: string;
  try {
    if (quoteId) {
      savedId = (await updateQuote(db, user.id, quoteId, parsed.data, now, Number(version))).id;
    } else {
      if (!(await getProfile(db, user.id))) {
        return { message: "Complete seu perfil antes de criar orçamentos." };
      }
      savedId = (await createQuote(db, user.id, parsed.data, now)).id;
    }
  } catch (error) {
    if (quoteId && isStale(error)) return staleEdit(user.id, quoteId);
    return { message: actionErrorMessage(error), values };
  }

  revalidateQuote(savedId);
  redirect(`/painel/orcamentos/${savedId}`);
}

/** Draft, changes requested or expired → sent, with a new validity. `seenVersion`: see quoteVersion. */
export async function sendQuoteAction(quoteId: string, seenVersion: number): Promise<FormState> {
  const user = await requireUser();
  try {
    await sendQuote(getDb(), user.id, quoteId, new Date(), seenVersion);
  } catch (error) {
    if (isStale(error)) revalidateQuote(quoteId); // show the current version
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
