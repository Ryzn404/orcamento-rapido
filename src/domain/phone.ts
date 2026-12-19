import { formatDateBR } from "./dates";
import { formatBRL } from "./money";

/**
 * Normalizes a Brazilian phone number to 55 + DDD + number (12 or 13 digits),
 * the format wa.me expects. Returns null when it is not a valid number.
 */
export function normalizeBrazilianPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    digits = digits.slice(2);
  }
  const valid = /^[1-9]{2}(9\d{8}|[2-8]\d{7})$/.test(digits);
  return valid ? `55${digits}` : null;
}

/** "5511987654321" → "(11) 98765-4321" */
export function formatPhone(digits: string): string {
  const national = digits.startsWith("55") ? digits.slice(2) : digits;
  const match = national.match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : digits;
}

export function whatsappLink(phoneDigits: string, message: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function quoteWhatsappMessage(input: {
  clientName: string;
  businessName: string;
  quoteNumber: string;
  totalCents: number;
  validUntil: Date | null;
  url: string;
}): string {
  const validity = input.validUntil ? `, válido até ${formatDateBR(input.validUntil)}` : "";
  return (
    `Olá, ${input.clientName}! Aqui é da ${input.businessName}. ` +
    `Segue o orçamento nº ${input.quoteNumber}, no valor de ${formatBRL(input.totalCents)}${validity}: ${input.url}`
  );
}
