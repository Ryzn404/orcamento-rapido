import { isValidCnpj, isValidCpf } from "./documents";

/**
 * Pix key types and their BR Code formatting, as in the BCB "Manual de Padrões
 * para Iniciação do Pix" §2.5.1: CPF/CNPJ without mask, e-mail, phone as
 * +55DDNNNNNNNNN and the random key (EVP) as a UUID with hyphens.
 */
export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "evp";

export const PIX_KEY_TYPES: { value: PixKeyType; label: string }[] = [
  { value: "cpf", label: "CPF" },
  { value: "cnpj", label: "CNPJ" },
  { value: "email", label: "E-mail" },
  { value: "phone", label: "Celular" },
  { value: "evp", label: "Chave aleatória" },
];

export type PixKeyResult = { ok: true; key: string } | { ok: false; error: string };

const MAX_KEY_LENGTH = 77;
// Same characters as the e-mail pattern of the BCB's DICT API: ASCII only, so the BR Code stays valid.
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function normalizePixKey(type: PixKeyType, raw: string): PixKeyResult {
  const text = raw.trim();
  switch (type) {
    case "cpf": {
      const key = text.replace(/[\s.\-]/g, "");
      return isValidCpf(key) ? { ok: true, key } : { ok: false, error: "CPF inválido." };
    }
    case "cnpj": {
      const key = text.replace(/[\s.\-/]/g, "").toUpperCase();
      return isValidCnpj(key) ? { ok: true, key } : { ok: false, error: "CNPJ inválido." };
    }
    case "email": {
      const key = text.toLowerCase();
      return EMAIL.test(key) && key.length <= MAX_KEY_LENGTH
        ? { ok: true, key }
        : { ok: false, error: "E-mail inválido." };
    }
    case "phone": {
      let digits = text.replace(/\D/g, "");
      if (digits.length === 13 && digits.startsWith("55")) digits = digits.slice(2);
      return /^[1-9]{2}9\d{8}$/.test(digits)
        ? { ok: true, key: `+55${digits}` }
        : { ok: false, error: "Use um celular com DDD, ex.: (11) 98765-4321." };
    }
    case "evp": {
      const key = text.toLowerCase();
      return UUID.test(key)
        ? { ok: true, key }
        : { ok: false, error: "Chave aleatória inválida (formato 123e4567-e89b-12d3-a456-426614174000)." };
    }
  }
}
