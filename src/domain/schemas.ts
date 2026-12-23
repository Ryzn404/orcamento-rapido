import { z } from "zod";
import { normalizeDocument } from "./documents";
import { formatBRL, formatQuantity, parseBRL, parsePercent, parseQuantity } from "./money";
import { normalizeBrazilianPhone } from "./phone";
import { MAX_PIX_AMOUNT_CENTS, toEmvText } from "./pix/br-code";
import { normalizePixKey, type PixKeyType } from "./pix-key";
import { calcQuoteTotals, type Discount } from "./quote-calc";

/**
 * Form schemas shared by client and server. They accept the strings typed in
 * the forms (pt-BR formats) and return normalized, integer values.
 */

const MAX_CENTS = 100_000_000; // R$ 1.000.000,00
const MAX_QUANTITY_MILLI = 100_000_000; // 100.000 units
const MAX_EMAIL_LENGTH = 254;
const MAX_EMAIL_MESSAGE = `O e-mail pode ter no máximo ${MAX_EMAIL_LENGTH} caracteres.`;

/** formatBRL with a plain space, for messages. */
const brl = (cents: number) => formatBRL(cents).replace("\u00a0", " ");
const MAX_CENTS_MESSAGE = `O valor máximo é ${brl(MAX_CENTS)}.`;

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} precisa ter pelo menos ${min} caractere${min > 1 ? "s" : ""}.`)
    .max(max, `${label} pode ter no máximo ${max} caracteres.`);

/**
 * Lets a check that needs several fields run when other fields are wrong, so
 * that the form shows every error at once. By default zod skips it.
 */
const whenValid = (...fields: string[]) => ({
  // An issue without a path: the value is not even an object.
  when: ({ issues }: z.core.ParsePayload) =>
    issues.every(({ path = [] }) => path.length > 0 && !fields.includes(String(path[0]))),
});

const price = z.string().transform((value, ctx) => {
  const cents = parseBRL(value);
  if (cents !== null && cents <= MAX_CENTS) return cents;
  ctx.addIssue({ code: "custom", message: cents === null ? "Valor inválido." : MAX_CENTS_MESSAGE });
  return z.NEVER;
});

const PIX_KEY_TYPE_VALUES = ["cpf", "cnpj", "email", "phone", "evp"] as const satisfies readonly PixKeyType[];

/** The name and the city go into the Pix code, which only carries printable ASCII. */
const hasPixText = (value: string) => toEmvText(value, 1) !== "";

export const profileSchema = z
  .object({
    businessName: text(2, 80, "O nome").refine(
      hasPixText,
      "Use letras de A a Z ou números: o nome vai no código Pix.",
    ),
    document: z.string().transform((value, ctx) => {
      const document = normalizeDocument(value);
      if (document) return document;
      ctx.addIssue({ code: "custom", message: "CPF ou CNPJ inválido." });
      return z.NEVER;
    }),
    phone: z.string().transform((value, ctx) => {
      const phone = normalizeBrazilianPhone(value);
      if (phone) return phone;
      ctx.addIssue({ code: "custom", message: "Telefone inválido. Use DDD + número." });
      return z.NEVER;
    }),
    city: text(2, 60, "A cidade").refine(
      hasPixText,
      "Use letras de A a Z ou números: a cidade vai no código Pix.",
    ),
    pixKeyType: z.enum(PIX_KEY_TYPE_VALUES, "Escolha o tipo da chave Pix."),
    pixKey: z.string(),
  })
  .superRefine((data, ctx) => {
    const pix = normalizePixKey(data.pixKeyType, data.pixKey);
    if (pix.ok) data.pixKey = pix.key;
    else ctx.addIssue({ code: "custom", path: ["pixKey"], message: pix.error });
  }, whenValid("pixKeyType", "pixKey"))
  .transform(({ document, ...data }) => ({ ...data, document: document.value, documentType: document.type }));

export type ProfileInput = z.output<typeof profileSchema>;

export const serviceSchema = z
  .object({ name: text(2, 80, "O nome"), unit: text(1, 20, "A unidade"), defaultPrice: price })
  .transform(({ defaultPrice, ...data }) => ({ ...data, defaultPriceCents: defaultPrice }));

export type ServiceInput = z.output<typeof serviceSchema>;

/** The contact fields are optional: empty is saved as null. */
export const clientSchema = z.object({
  name: text(2, 80, "O nome"),
  whatsapp: z.string().transform((value, ctx) => {
    if (!value.trim()) return null;
    const whatsapp = normalizeBrazilianPhone(value);
    if (whatsapp) return whatsapp;
    ctx.addIssue({ code: "custom", message: "WhatsApp inválido. Use DDD + número." });
    return z.NEVER;
  }),
  email: z.string().transform((value, ctx) => {
    const email = value.trim().toLowerCase();
    if (!email) return null;
    if (email.length > MAX_EMAIL_LENGTH) {
      ctx.addIssue({ code: "custom", message: MAX_EMAIL_MESSAGE });
    } else if (!z.email().safeParse(email).success) {
      ctx.addIssue({ code: "custom", message: "E-mail inválido." });
    }
    return email;
  }),
});

export type ClientInput = z.output<typeof clientSchema>;

const quoteItemSchema = z
  .object({
    serviceId: z.string().min(1).nullish(),
    description: text(1, 120, "A descrição"),
    unit: text(1, 20, "A unidade"),
    quantity: z.string().transform((value, ctx) => {
      const milli = parseQuantity(value);
      if (milli === null || milli <= 0 || milli > MAX_QUANTITY_MILLI) {
        const tooBig = milli !== null && milli > MAX_QUANTITY_MILLI;
        const message = tooBig ? `A quantidade máxima é ${formatQuantity(MAX_QUANTITY_MILLI)}.` : "Quantidade inválida.";
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return milli;
    }),
    unitPrice: price,
  })
  .transform(({ serviceId, description, unit, quantity, unitPrice }) => ({
    serviceId: serviceId ?? null,
    description,
    unit,
    quantityMilli: quantity,
    unitPriceCents: unitPrice,
  }));

const DISCOUNT_TYPES = ["none", "percent", "amount"] as const;

/** undefined when the value cannot be read; zero is no discount. */
function parseDiscount(type: (typeof DISCOUNT_TYPES)[number], value: string): Discount | undefined {
  if (type === "none") return null;
  const parsed = type === "percent" ? parsePercent(value) : parseBRL(value);
  if (parsed === null) return undefined;
  if (parsed === 0) return null;
  return type === "percent" ? { type, basisPoints: parsed } : { type, cents: parsed };
}

const subtotalOf = (items: z.output<typeof quoteItemSchema>[]) =>
  calcQuoteTotals({ items, discount: null, depositPercent: 0 }).subtotalCents;

export const quoteFormSchema = z
  .object({
    clientId: z.string().min(1, "Escolha um cliente."),
    items: z.array(quoteItemSchema).min(1, "Adicione pelo menos um item.").max(50, "Máximo de 50 itens."),
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.string().default(""),
    validityDays: z.coerce
      .number("Validade inválida.")
      .int("Validade inválida.")
      .min(1, "A validade mínima é 1 dia.")
      .max(365, "A validade máxima é 365 dias."),
    depositPercent: z.coerce
      .number("Sinal inválido.")
      .int("Use um número inteiro.")
      .min(0, "O sinal não pode ser negativo.")
      .max(100, "O sinal vai até 100%."),
    terms: z.string().trim().max(2000, "As condições podem ter no máximo 2000 caracteres.").default(""),
  })
  .superRefine(({ discountType, discountValue }, ctx) => {
    if (parseDiscount(discountType, discountValue) !== undefined) return;
    const message = discountType === "percent" ? "Percentual inválido (0 a 100)." : "Valor inválido.";
    ctx.addIssue({ code: "custom", path: ["discountValue"], message });
  }, whenValid("discountType", "discountValue"))
  .superRefine(({ items }, ctx) => {
    if (subtotalOf(items) <= MAX_PIX_AMOUNT_CENTS) return;
    const message = `O orçamento pode somar no máximo ${brl(MAX_PIX_AMOUNT_CENTS)}.`;
    ctx.addIssue({ code: "custom", path: ["items"], message });
  }, whenValid("items"))
  .superRefine(({ items, discountType, discountValue }, ctx) => {
    const discount = parseDiscount(discountType, discountValue);
    if (discount?.type !== "amount" || discount.cents <= subtotalOf(items)) return;
    ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Desconto maior que o subtotal." });
  }, whenValid("items", "discountType", "discountValue"))
  .transform(({ discountType, discountValue, ...data }) => ({
    ...data,
    discount: parseDiscount(discountType, discountValue) ?? null,
  }));

export type QuoteFormValues = z.input<typeof quoteFormSchema>;
export type QuoteInput = z.output<typeof quoteFormSchema>;

export const approveSchema = z.object({ name: text(2, 100, "O nome") });
export const changesSchema = z.object({ message: text(3, 1000, "A mensagem") });

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("E-mail inválido.").max(MAX_EMAIL_LENGTH, MAX_EMAIL_MESSAGE));

export const signUpSchema = z.object({
  name: text(2, 80, "O nome"),
  email,
  password: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(128, "A senha pode ter no máximo 128 caracteres."),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Informe a senha."),
});
