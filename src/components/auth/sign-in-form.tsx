"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/server/actions/auth";
import { initialFormState } from "@/lib/form";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/fields";

export const DEMO_EMAIL = "demo@orcamento-rapido.example";
export const DEMO_PASSWORD = "demo1234";

export function SignInForm({ showDemo }: { showDemo: boolean }) {
  const [state, action] = useActionState(signIn, initialFormState);
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold text-slate-900">Entrar</h1>
      <form action={action} className="mt-5 space-y-4" noValidate>
        {state.message ? <Alert tone="error">{state.message}</Alert> : null}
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
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        <SubmitButton className="w-full" pendingText="Entrando…">
          Entrar
        </SubmitButton>
      </form>
      {showDemo ? (
        <form action={action} className="mt-3">
          <input type="hidden" name="email" value={DEMO_EMAIL} />
          <input type="hidden" name="password" value={DEMO_PASSWORD} />
          <SubmitButton variant="secondary" className="w-full" pendingText="Entrando…">
            Entrar com a conta de demonstração
          </SubmitButton>
        </form>
      ) : null}
      <p className="mt-5 text-center text-sm text-slate-600">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-emerald-700 hover:underline">
          Criar conta
        </Link>
      </p>
    </Card>
  );
}
