"use client";

import { useActionState } from "react";
import { PIX_KEY_TYPES } from "@/domain/pix-key";
import { initialFormState } from "@/lib/form";
import { saveProfile } from "@/server/actions/profile";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { SelectField, TextField, controlClass } from "@/components/ui/fields";

export type ProfileFormValues = {
  businessName: string;
  document: string;
  phone: string;
  city: string;
  pixKeyType: string;
  pixKey: string;
};

export function ProfileForm({ initial, logoDataUrl }: { initial: ProfileFormValues; logoDataUrl: string | null }) {
  const [state, action] = useActionState(saveProfile, initialFormState);
  const v = { ...initial, ...state.values };
  const errors = state.fieldErrors ?? {};
  return (
    <Card className="p-6">
      <form action={action} className="space-y-5" noValidate>
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        {state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Nome ou empresa"
            name="businessName"
            autoComplete="organization"
            required
            defaultValue={v.businessName}
            error={errors.businessName}
          />
          <TextField
            label="CPF ou CNPJ"
            name="document"
            inputMode="text"
            required
            defaultValue={v.document}
            error={errors.document}
          />
          <TextField
            label="Telefone (WhatsApp)"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            defaultValue={v.phone}
            error={errors.phone}
          />
          <TextField
            label="Cidade"
            name="city"
            autoComplete="address-level2"
            required
            defaultValue={v.city}
            error={errors.city}
          />
          <SelectField
            label="Tipo da chave Pix"
            name="pixKeyType"
            required
            defaultValue={v.pixKeyType}
            error={errors.pixKeyType}
          >
            <option value="" disabled>
              Escolha…
            </option>
            {PIX_KEY_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Chave Pix"
            name="pixKey"
            required
            defaultValue={v.pixKey}
            error={errors.pixKey}
            hint="Usada para gerar o Pix do sinal."
          />
        </div>

        <fieldset className="rounded-lg border border-slate-200 p-4">
          <legend className="px-1 text-sm font-medium text-slate-700">Logo</legend>
          {logoDataUrl ? (
            <div className="mb-3 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- small data URL, nothing to optimize */}
              <img
                src={logoDataUrl}
                alt="Logo atual"
                className="h-16 w-16 rounded-lg border border-slate-200 object-contain"
              />
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="removeLogo"
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                Remover logo
              </label>
            </div>
          ) : null}
          <label htmlFor="logo" className="block text-sm text-slate-700">
            {logoDataUrl ? "Trocar logo" : "Enviar logo"}
          </label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg"
            aria-invalid={errors.logo ? true : undefined}
            aria-describedby="logo-help"
            className={`${controlClass(errors.logo)} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium`}
          />
          <p id="logo-help" className={`mt-1 text-xs ${errors.logo ? "text-sm text-rose-700" : "text-slate-500"}`}>
            {errors.logo ?? "PNG ou JPEG, até 300 KB. Aparece no orçamento e no PDF."}
          </p>
        </fieldset>

        <SubmitButton>Salvar perfil</SubmitButton>
      </form>
    </Card>
  );
}
