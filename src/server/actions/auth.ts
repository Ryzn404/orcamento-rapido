"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { signInSchema, signUpSchema } from "@/domain/schemas";
import { fieldErrors, formValues, type FormState } from "@/lib/form";
import { getAuth } from "../auth";

function authErrorMessage(error: unknown): string {
  const code = error instanceof APIError ? String(error.body?.code ?? "") : "";
  if (code.includes("ALREADY_EXISTS")) return "Já existe uma conta com este e-mail.";
  if (code === "INVALID_EMAIL_OR_PASSWORD") return "E-mail ou senha incorretos.";
  if (code === "PASSWORD_TOO_SHORT") return "A senha precisa ter pelo menos 8 caracteres.";
  if (code === "INVALID_EMAIL") return "E-mail inválido.";
  console.error(error);
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

export async function signUp(_state: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["name", "email", "password"]);
  const keep = { name: values.name, email: values.email };
  const parsed = signUpSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: keep };
  try {
    await getAuth().api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    return { message: authErrorMessage(error), values: keep };
  }
  redirect("/painel/perfil?boas-vindas=1", RedirectType.replace); // "back" would show the form again
}

export async function signIn(_state: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email", "password"]);
  const parsed = signInSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: { email: values.email } };
  try {
    await getAuth().api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    return { message: authErrorMessage(error), values: { email: values.email } };
  }
  redirect("/painel", RedirectType.replace);
}

export async function signOut(): Promise<void> {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/entrar");
}
