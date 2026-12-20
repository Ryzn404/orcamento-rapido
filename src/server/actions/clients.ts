"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { clientSchema } from "@/domain/schemas";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { ClientHasQuotesError, NotFoundError } from "../errors";
import { createClient, deleteClient, updateClient } from "../repositories/clients";
import { requireUser } from "../session";

const KEYS = ["name", "whatsapp", "email"] as const;

/** Creates a client, or updates it when the form carries an `id`. */
export async function saveClient(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const values = formValues(formData, KEYS);
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    if (id) await updateClient(getDb(), user.id, id, parsed.data);
    else await createClient(getDb(), user.id, parsed.data);
  } catch (error) {
    if (error instanceof NotFoundError) return { message: error.message, values };
    throw error;
  }
  revalidatePath("/painel/clientes");
  if (id) redirect("/painel/clientes");
  return { success: "Cliente adicionado." };
}

export async function removeClient(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await deleteClient(getDb(), user.id, String(formData.get("id") ?? ""));
  } catch (error) {
    if (error instanceof ClientHasQuotesError || error instanceof NotFoundError) {
      revalidatePath("/painel/clientes");
      return { message: error.message };
    }
    throw error;
  }
  revalidatePath("/painel/clientes");
  return {};
}
