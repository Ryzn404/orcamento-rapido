/**
 * CPF and CNPJ validation. The CNPJ accepts the alphanumeric format that the
 * Receita Federal issues since July 2026: 12 characters [0-9A-Z] followed by 2
 * numeric check digits. Each character is worth its ASCII code minus 48
 * ("0".."9" → 0..9, "A" → 17 … "Z" → 42); weights and modulo 11 are unchanged.
 */

const stripMask = (raw: string) => raw.replace(/[\s.\-/]/g, "").toUpperCase();

function checkDigit(values: number[], weights: number[]): number {
  const sum = values.reduce((acc, value, i) => acc + value * weights[i], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidCpf(raw: string): boolean {
  const cpf = stripMask(raw);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digits = [...cpf].map(Number);
  const d1 = checkDigit(digits.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = checkDigit(digits.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === digits[9] && d2 === digits[10];
}

const CNPJ_WEIGHTS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export function isValidCnpj(raw: string): boolean {
  const cnpj = stripMask(raw);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  const values = [...cnpj].map((char) => char.charCodeAt(0) - 48);
  const d1 = checkDigit(values.slice(0, 12), CNPJ_WEIGHTS_1);
  const d2 = checkDigit(values.slice(0, 13), CNPJ_WEIGHTS_2);
  return d1 === values[12] && d2 === values[13];
}

export type DocumentType = "cpf" | "cnpj";

export function normalizeDocument(raw: string): { type: DocumentType; value: string } | null {
  const value = stripMask(raw);
  if (value.length === 11 && isValidCpf(value)) return { type: "cpf", value };
  if (value.length === 14 && isValidCnpj(value)) return { type: "cnpj", value };
  return null;
}

export function formatDocument(value: string): string {
  if (value.length === 11) return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  if (value.length === 14) return value.replace(/^(.{2})(.{3})(.{3})(.{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  return value;
}
