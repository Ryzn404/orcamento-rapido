"use client";

import { useId, useState, type ChangeEvent } from "react";
import { PIX_KEY_TYPES } from "@/domain/pix-key";
import type { FormState } from "@/lib/form";
import { useFormAction } from "@/lib/use-form-action";
import { logoFileError } from "@/lib/logo";
import { saveProfile } from "@/server/actions/profile";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { SelectField, TextField, controlClass } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

export type ProfileFormValues = {
  businessName: string;
  document: string;
  phone: string;
  city: string;
  pixKeyType: string;
  pixKey: string;
};

export function ProfileForm({ initial, logoDataUrl }: { initial: ProfileFormValues; logoDataUrl: string | null }) {
  const [state, action] = useFormAction(saveProfile);
  const v = { ...initial, ...state.values };
  const errors = state.fieldErrors ?? {};
  const logoId = useId();
  // The check made when a logo is chosen replaces the answer of the server, until the next answer.
  const [checked, setChecked] = useState<{ state: FormState; error: string | null } | null>(null);
  const logoError = checked?.state === state ? checked.error : errors.logo;

  async function checkLogo({ currentTarget: input }: ChangeEvent<HTMLInputElement>) {
    const file = input.files?.[0];
    const error = file ? await logoFileError(file) : null;
    if (input.files?.[0] !== file) return; // another one was chosen meanwhile
    if (error) input.value = "";
    setChecked({ state, error });
  }

  return (
    <Card className="p-6">
      <StateForm state={state} action={action} className="space-y-5">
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
          <label htmlFor={logoId} className="block text-sm text-slate-700">
            {logoDataUrl ? "Trocar logo" : "Enviar logo"}
          </label>
          <input
            id={logoId}
            name="logo"
            type="file"
            accept="image/png,image/jpeg"
            onChange={checkLogo}
            aria-invalid={logoError ? true : undefined}
            aria-describedby={`${logoId}-help`}
            className={`${controlClass(logoError ?? undefined)} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium`}
          />
          <p id={`${logoId}-help`} role="status" className={`mt-1 ${logoError ? "text-sm text-rose-700" : "text-xs text-slate-500"}`}>
            {logoError ?? "PNG ou JPEG, até 300 KB. Aparece no orçamento e no PDF."}
          </p>
        </fieldset>

        <SubmitButton>Salvar perfil</SubmitButton>
      </StateForm>
    </Card>
  );
}
