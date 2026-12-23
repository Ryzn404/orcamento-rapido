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

/** formatBRL with a plain space, for messages. */
const brl = (cents: number) => formatBRL(cents).replace("\u00a0", " ");
const MAX_CENTS_MESSAGE = `O valor máximo é ${brl(MAX_CENTS)}.`;

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} precisa ter pelo menos ${min} caractere${min > 1 ? "s" : ""}.`)
    .max(max, `${label} pode ter no máximo ${max} caracteres.`);

const PIX_KEY_TYPE_VALUES = ["cpf", "cnpj", "email", "phone", "evp"] as const satisfies readonly PixKeyType[];

export const profileSchema = z
  .object({
    businessName: text(2, 80, "O nome"),
    document: z.string(),
    phone: z.string(),
    city: text(2, 60, "A cidade"),
    pixKeyType: z.enum(PIX_KEY_TYPE_VALUES, "Escolha o tipo da chave Pix."),
    pixKey: z.string(),
  })
  .transform((data, ctx) => {
    // Both go into the Pix code, which only carries printable ASCII.
    const hasPixText = (value: string) => toEmvText(value, 1) !== "";
    const nameFits = hasPixText(data.businessName);
    if (!nameFits) {
      ctx.addIssue({
        code: "custom",
        path: ["businessName"],
        message: "Use letras de A a Z ou números: o nome vai no código Pix.",
      });
    }
    const cityFits = hasPixText(data.city);
    if (!cityFits) {
      ctx.addIssue({
        code: "custom",
        path: ["city"],
        message: "Use letras de A a Z ou números: a cidade vai no código Pix.",
      });
    }

    const document = normalizeDocument(data.document);
    if (!document) ctx.addIssue({ code: "custom", path: ["document"], message: "CPF ou CNPJ inválido." });

    const phone = normalizeBrazilianPhone(data.phone);
    if (!phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "Telefone inválido. Use DDD + número." });

    const pix = normalizePixKey(data.pixKeyType, data.pixKey);
    if (!pix.ok) ctx.addIssue({ code: "custom", path: ["pixKey"], message: pix.error });

    if (!nameFits || !cityFits || !document || !phone || !pix.ok) return z.NEVER;
    return {
      businessName: data.businessName,
      document: document.value,
      documentType: document.type,
      phone,
      city: data.city,
      pixKeyType: data.pixKeyType,
      pixKey: pix.key,
    };
  });

export type ProfileInput = z.output<typeof profileSchema>;

export const serviceSchema = z
  .object({
    name: text(2, 80, "O nome"),
    unit: text(1, 20, "A unidade"),
    defaultPrice: z.string(),
  })
  .transform((data, ctx) => {
    const cents = parseBRL(data.defaultPrice);
    if (cents === null || cents > MAX_CENTS) {
      const message = cents === null ? "Valor inválido." : MAX_CENTS_MESSAGE;
      ctx.addIssue({ code: "custom", path: ["defaultPrice"], message });
      return z.NEVER;
    }
    return { name: data.name, unit: data.unit, defaultPriceCents: cents };
  });

export type ServiceInput = z.output<typeof serviceSchema>;

export const clientSchema = z
  .object({
    name: text(2, 80, "O nome"),
    whatsapp: z.string().trim().optional(),
    email: z.string().trim().optional(),
  })
  .transform((data, ctx) => {
    const whatsapp = data.whatsapp ? normalizeBrazilianPhone(data.whatsapp) : null;
    if (data.whatsapp && !whatsapp) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "WhatsApp inválido. Use DDD + número." });
    }
    const email = data.email ? data.email.toLowerCase() : null;
    if (email && email.length > MAX_EMAIL_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: `O e-mail pode ter no máximo ${MAX_EMAIL_LENGTH} caracteres.`,
      });
    } else if (email && !z.email().safeParse(email).success) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "E-mail inválido." });
    }
    return { name: data.name, whatsapp, email };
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
    unitPrice: z.string().transform((value, ctx) => {
      const cents = parseBRL(value);
      if (cents === null || cents > MAX_CENTS) {
        ctx.addIssue({ code: "custom", message: cents === null ? "Valor inválido." : MAX_CENTS_MESSAGE });
        return z.NEVER;
      }
      return cents;
    }),
  })
  .transform(({ serviceId, description, unit, quantity, unitPrice }) => ({
    serviceId: serviceId ?? null,
    description,
    unit,
    quantityMilli: quantity,
    unitPriceCents: unitPrice,
  }));

export const quoteFormSchema = z
  .object({
    clientId: z.string().min(1, "Escolha um cliente."),
    items: z.array(quoteItemSchema).min(1, "Adicione pelo menos um item.").max(50, "Máximo de 50 itens."),
    discountType: z.enum(["none", "percent", "amount"]),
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
  .transform((data, ctx) => {
    const { subtotalCents } = calcQuoteTotals({ items: data.items, discount: null, depositPercent: 0 });
    if (subtotalCents > MAX_PIX_AMOUNT_CENTS) {
      const message = `O orçamento pode somar no máximo ${brl(MAX_PIX_AMOUNT_CENTS)}.`;
      ctx.addIssue({ code: "custom", path: ["items"], message });
      return z.NEVER;
    }

    let discount: Discount = null;
    if (data.discountType === "percent") {
      const basisPoints = parsePercent(data.discountValue);
      if (basisPoints === null) {
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Percentual inválido (0 a 100)." });
        return z.NEVER;
      }
      if (basisPoints > 0) discount = { type: "percent", basisPoints };
    } else if (data.discountType === "amount") {
      const cents = parseBRL(data.discountValue);
      if (cents === null) {
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Valor inválido." });
        return z.NEVER;
      }
      if (cents > subtotalCents) {
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Desconto maior que o subtotal." });
        return z.NEVER;
      }
      if (cents > 0) discount = { type: "amount", cents };
    }
    return {
      clientId: data.clientId,
      items: data.items,
      discount,
      validityDays: data.validityDays,
      depositPercent: data.depositPercent,
      terms: data.terms,
    };
  });

export type QuoteFormValues = z.input<typeof quoteFormSchema>;
export type QuoteInput = z.output<typeof quoteFormSchema>;

export const approveSchema = z.object({ name: text(2, 100, "O nome") });
export const changesSchema = z.object({ message: text(3, 1000, "A mensagem") });

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("E-mail inválido."));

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
