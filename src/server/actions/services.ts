"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { serviceSchema } from "@/domain/schemas";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { NotFoundError } from "../errors";
import { createService, deleteService, updateService } from "../repositories/services";
import { requireUser } from "../session";

const KEYS = ["name", "unit", "defaultPrice"] as const;

/** Creates a service, or updates it when the form carries an `id`. */
export async function saveService(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const values = formValues(formData, KEYS);
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  try {
    if (id) await updateService(getDb(), user.id, id, parsed.data);
    else await createService(getDb(), user.id, parsed.data);
  } catch (error) {
    if (error instanceof NotFoundError) return { message: error.message, values };
    throw error;
  }
  revalidatePath("/painel/catalogo");
  if (id) redirect("/painel/catalogo");
  return { success: "Serviço adicionado." };
}

export async function removeService(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await deleteService(getDb(), user.id, String(formData.get("id") ?? ""));
  } catch (error) {
    if (error instanceof NotFoundError) {
      revalidatePath("/painel/catalogo");
      return { message: error.message };
    }
    throw error;
  }
  revalidatePath("/painel/catalogo");
  return {};
}
