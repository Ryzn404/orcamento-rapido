import { describe, expect, test } from "vitest";
import { approveSchema, changesSchema, clientSchema, profileSchema, quoteFormSchema, serviceSchema } from "./schemas";

const validQuote = {
  clientId: "client-1",
  items: [
    { serviceId: "svc-1", description: "Instalação de tomada", unit: "ponto", quantity: "2", unitPrice: "85,00" },
    { serviceId: null, description: "Passagem de fiação", unit: "metro", quantity: "1,5", unitPrice: "18,50" },
  ],
  discountType: "percent",
  discountValue: "10",
  validityDays: "15",
  depositPercent: "30",
  terms: "  Pagamento do restante na conclusão.  ",
};

function issues(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
}

describe("quoteFormSchema", () => {
  test("parses form strings into integer values", () => {
    const result = quoteFormSchema.parse(validQuote);
    expect(result).toEqual({
      clientId: "client-1",
      items: [
        { serviceId: "svc-1", description: "Instalação de tomada", unit: "ponto", quantityMilli: 2000, unitPriceCents: 8500 },
        { serviceId: null, description: "Passagem de fiação", unit: "metro", quantityMilli: 1500, unitPriceCents: 1850 },
      ],
      discount: { type: "percent", basisPoints: 1000 },
      validityDays: 15,
      depositPercent: 30,
      terms: "Pagamento do restante na conclusão.",
    });
  });

  test("no discount when the type is none", () => {
    expect(quoteFormSchema.parse({ ...validQuote, discountType: "none", discountValue: "" }).discount).toBeNull();
  });

  test("rejects a fixed discount above the subtotal", () => {
    const result = quoteFormSchema.safeParse({ ...validQuote, discountType: "amount", discountValue: "500,00" });
    expect(result.success).toBe(false);
    expect(issues(result)).toMatchObject({ discountValue: "Desconto maior que o subtotal." });
  });

  test("rejects quotes without items, bad numbers and out-of-range percentages", () => {
    expect(quoteFormSchema.safeParse({ ...validQuote, items: [] }).success).toBe(false);
    expect(quoteFormSchema.safeParse({ ...validQuote, depositPercent: "101" }).success).toBe(false);
    const bad = quoteFormSchema.safeParse({
      ...validQuote,
      items: [{ ...validQuote.items[0], quantity: "0", unitPrice: "abc" }],
    });
    expect(issues(bad)).toMatchObject({
      "items.0.quantity": "Quantidade inválida.",
      "items.0.unitPrice": "Valor inválido.",
    });
  });
});

describe("profileSchema", () => {
  const profile = {
    businessName: " Elétrica Duarte ",
    document: "12.ABC.345/01DE-35",
    phone: "(11) 98765-4321",
    city: "São Paulo",
    pixKeyType: "email",
    pixKey: " Contato@Duarte.example ",
  };

  test("normalizes document, phone and Pix key", () => {
    expect(profileSchema.parse(profile)).toEqual({
      businessName: "Elétrica Duarte",
      document: "12ABC34501DE35",
      documentType: "cnpj",
      phone: "5511987654321",
      city: "São Paulo",
      pixKeyType: "email",
      pixKey: "contato@duarte.example",
    });
  });

  test("rejects an invalid CPF/CNPJ and a key that does not match its type", () => {
    const result = profileSchema.safeParse({ ...profile, document: "123", pixKeyType: "cpf", pixKey: "abc" });
    expect(issues(result)).toMatchObject({ document: "CPF ou CNPJ inválido.", pixKey: "CPF inválido." });
  });
});

describe("serviceSchema and clientSchema", () => {
  test("service price is read as cents", () => {
    expect(serviceSchema.parse({ name: "Visita técnica", unit: "un", defaultPrice: "120,00" })).toEqual({
      name: "Visita técnica",
      unit: "un",
      defaultPriceCents: 12000,
    });
  });

  test("client contact fields are optional but validated", () => {
    expect(clientSchema.parse({ name: "Carla Mendes", whatsapp: "", email: "" })).toEqual({
      name: "Carla Mendes",
      whatsapp: null,
      email: null,
    });
    expect(clientSchema.parse({ name: "Carla", whatsapp: "(11) 98765-4321", email: "Carla@Email.example" })).toEqual({
      name: "Carla",
      whatsapp: "5511987654321",
      email: "carla@email.example",
    });
    expect(issues(clientSchema.safeParse({ name: "Carla", whatsapp: "123", email: "x" }))).toMatchObject({
      whatsapp: "WhatsApp inválido. Use DDD + número.",
      email: "E-mail inválido.",
    });
  });
});

describe("public answers", () => {
  test("approval needs a name and change requests need a message", () => {
    expect(approveSchema.safeParse({ name: " " }).success).toBe(false);
    expect(approveSchema.parse({ name: " Carla " })).toEqual({ name: "Carla" });
    expect(changesSchema.safeParse({ message: "ok" }).success).toBe(false);
  });
});

describe("auth forms", () => {
  test("sign up normalizes the e-mail and requires an 8+ character password", async () => {
    const { signUpSchema } = await import("./schemas");
    expect(signUpSchema.parse({ name: " Ana ", email: " Ana@Exemplo.test ", password: "12345678" })).toEqual({
      name: "Ana",
      email: "ana@exemplo.test",
      password: "12345678",
    });
    const result = signUpSchema.safeParse({ name: "Ana", email: "ana", password: "123" });
    expect(issues(result)).toMatchObject({
      email: "E-mail inválido.",
      password: "A senha precisa ter pelo menos 8 caracteres.",
    });
  });

  test("sign in only needs a valid e-mail and a password", async () => {
    const { signInSchema } = await import("./schemas");
    expect(signInSchema.safeParse({ email: "ana@exemplo.test", password: "x" }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "ana@exemplo.test", password: "" }).success).toBe(false);
  });
});
