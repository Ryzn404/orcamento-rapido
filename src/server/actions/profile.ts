"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { formatDocument } from "@/domain/documents";
import { formatPhone } from "@/domain/phone";
import { profileSchema } from "@/domain/schemas";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { MAX_LOGO_BYTES, logoToDataUrl } from "@/lib/logo";
import { requireUser } from "../session";
import { upsertProfile } from "../repositories/profiles";

const KEYS = ["businessName", "document", "phone", "city", "pixKeyType", "pixKey"] as const;

export async function saveProfile(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = formValues(formData, KEYS);
  const parsed = profileSchema.safeParse(values);
  const errors = parsed.success ? {} : fieldErrors(parsed.error);

  // undefined keeps the saved logo, null removes it, a string replaces it.
  let logoDataUrl: string | null | undefined;
  const file = formData.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_LOGO_BYTES) {
      errors.logo = "A logo pode ter no máximo 300 KB.";
    } else {
      const result = logoToDataUrl(new Uint8Array(await file.arrayBuffer()));
      if (result.ok) logoDataUrl = result.dataUrl;
      else errors.logo = result.error;
    }
  } else if (formData.get("removeLogo") === "on") {
    logoDataUrl = null;
  }

  if (!parsed.success || Object.keys(errors).length > 0) return { fieldErrors: errors, values };

  await upsertProfile(getDb(), user.id, { ...parsed.data, logoDataUrl });
  revalidatePath("/painel/perfil");
  return {
    success: "Perfil salvo.",
    values: {
      ...values,
      businessName: parsed.data.businessName,
      document: formatDocument(parsed.data.document),
      phone: formatPhone(parsed.data.phone),
      city: parsed.data.city,
      pixKey: parsed.data.pixKey,
    },
  };
}
