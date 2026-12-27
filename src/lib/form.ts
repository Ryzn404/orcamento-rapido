import type { ZodError } from "zod";

/** State returned by Server Actions used with useActionState. */
export type FormState = {
  /** error shown above the form */
  message?: string;
  /** confirmation shown above the form */
  success?: string;
  fieldErrors?: Record<string, string>;
  /** submitted values, to refill the form after an error */
  values?: Record<string, string>;
};

export const initialFormState: FormState = {};

/** For when no answer came: what was asked may have been done, and asking again could do it twice. */
export const NOT_CONFIRMED =
  "O sistema não respondeu, e não dá para saber se isso foi concluído. Verifique sua conexão e confira antes de tentar de novo.";

export function fieldErrors(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in errors)) errors[key] = issue.message;
  }
  return errors;
}

export function formValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, String(formData.get(key) ?? "")]));
}
