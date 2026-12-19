"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/server/actions/auth";
import { initialFormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold text-slate-900">Criar conta</h1>
      <form action={action} className="mt-5 space-y-4" noValidate>
        {state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <TextField
          label="Seu nome"
          name="name"
          autoComplete="name"
          required
          defaultValue={state.values?.name}
          error={state.fieldErrors?.name}
        />
        <TextField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          error={state.fieldErrors?.email}
        />
        <TextField
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="Mínimo de 8 caracteres."
          error={state.fieldErrors?.password}
        />
        <SubmitButton className="w-full" pendingText="Criando conta…">
          Criar conta
        </SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-semibold text-emerald-700 hover:underline">
          Entrar
        </Link>
      </p>
    </Card>
  );
}
