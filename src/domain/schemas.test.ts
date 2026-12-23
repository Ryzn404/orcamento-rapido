import { describe, expect, test } from "vitest";
import type { ZodError } from "zod";
import { fieldErrors } from "@/lib/form";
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

/** The message that each field shows, as the forms get it. */
const issues = (result: { error?: ZodError }) => (result.error ? fieldErrors(result.error) : {});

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

describe("profileSchema and the Pix code", () => {
  const profile = { businessName: "Elétrica Duarte", document: "12.ABC.345/01DE-35", phone: "(11) 98765-4321", city: "São Paulo", pixKeyType: "email", pixKey: "contato@duarte.example" };

  test("rejects a name or a city without any character that the Pix code can carry", () => {
    expect(issues(profileSchema.safeParse({ ...profile, businessName: "电工" }))).toEqual({
      businessName: "Use letras de A a Z ou números: o nome vai no código Pix.",
    });
    expect(issues(profileSchema.safeParse({ ...profile, city: "東京" }))).toEqual({
      city: "Use letras de A a Z ou números: a cidade vai no código Pix.",
    });
  });

  test("keeps accents and emoji when there is something left for the Pix code", () => {
    expect(profileSchema.parse({ ...profile, businessName: "🔌 Elétrica do Ícaro" }).businessName).toBe("🔌 Elétrica do Ícaro");
  });
});

describe("limits of a quote", () => {
  const item = { ...validQuote.items[0], quantity: "10.000", unitPrice: "999.999,00" };

  test("accepts a subtotal up to R$ 9.999.999.999,99, the most a Pix code can carry", () => {
    const items = [item, { ...item, quantity: "1", unitPrice: "9.999,99" }];
    expect(quoteFormSchema.safeParse({ ...validQuote, items }).success).toBe(true);
  });

  test("rejects a subtotal above that", () => {
    const items = [item, { ...item, quantity: "1", unitPrice: "10.000,00" }];
    expect(issues(quoteFormSchema.safeParse({ ...validQuote, items }))).toEqual({
      items: "O orçamento pode somar no máximo R$ 9.999.999.999,99.",
    });
  });

  test("says what the maximum is when a price or a quantity is too big", () => {
    const items = [{ ...item, quantity: "100.001", unitPrice: "1.000.000,01" }];
    expect(issues(quoteFormSchema.safeParse({ ...validQuote, items }))).toEqual({
      "items.0.quantity": "A quantidade máxima é 100.000.",
      "items.0.unitPrice": "O valor máximo é R$ 1.000.000,00.",
    });
    expect(issues(serviceSchema.safeParse({ name: "Visita", unit: "un", defaultPrice: "1.000.000,01" }))).toEqual({
      defaultPrice: "O valor máximo é R$ 1.000.000,00.",
    });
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
    expect(issues(clientSchema.safeParse({ name: "Carla", whatsapp: "", email: `${"a".repeat(60)}@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(60)}.br` }))).toEqual({
      email: "O e-mail pode ter no máximo 254 caracteres.",
    });
    expect(issues(clientSchema.safeParse({ name: "Carla", whatsapp: "123", email: "x" }))).toMatchObject({
      whatsapp: "WhatsApp inválido. Use DDD + número.",
      email: "E-mail inválido.",
    });
  });
});

describe("all the wrong fields show their error at once", () => {
  test("profile", () => {
    const wrong = { businessName: "", document: "123", phone: "1", city: "", pixKeyType: "cpf", pixKey: "abc" };
    expect(issues(profileSchema.safeParse(wrong))).toEqual({
      businessName: "O nome precisa ter pelo menos 2 caracteres.",
      document: "CPF ou CNPJ inválido.",
      phone: "Telefone inválido. Use DDD + número.",
      city: "A cidade precisa ter pelo menos 2 caracteres.",
      pixKey: "CPF inválido.",
    });
    expect(issues(profileSchema.safeParse({ ...wrong, pixKeyType: "" }))).toMatchObject({
      document: "CPF ou CNPJ inválido.",
      pixKeyType: "Escolha o tipo da chave Pix.",
    });
  });

  test("service and client", () => {
    expect(issues(serviceSchema.safeParse({ name: "", unit: "", defaultPrice: "" }))).toEqual({
      name: "O nome precisa ter pelo menos 2 caracteres.",
      unit: "A unidade precisa ter pelo menos 1 caractere.",
      defaultPrice: "Valor inválido.",
    });
    expect(issues(clientSchema.safeParse({ name: "", whatsapp: "123", email: "x@" }))).toEqual({
      name: "O nome precisa ter pelo menos 2 caracteres.",
      whatsapp: "WhatsApp inválido. Use DDD + número.",
      email: "E-mail inválido.",
    });
  });

  test("a hand-made request without the fields, or with other types, gets errors instead of a crash", () => {
    for (const payload of [null, "", 5, [], {}, { ...validQuote, discountValue: 10 }, { ...validQuote, items: {} }]) {
      expect(quoteFormSchema.safeParse(payload).success).toBe(false);
    }
    expect(profileSchema.safeParse({ pixKeyType: "email", pixKey: null }).success).toBe(false);
  });

  test("quote: the discount and the maximum subtotal do not wait for the other fields", () => {
    const badItem = { ...validQuote, items: [{ ...validQuote.items[0], quantity: "0" }] };
    expect(issues(quoteFormSchema.safeParse({ ...badItem, clientId: "", discountValue: "101" }))).toEqual({
      clientId: "Escolha um cliente.",
      "items.0.quantity": "Quantidade inválida.",
      discountValue: "Percentual inválido (0 a 100).",
    });
    expect(issues(quoteFormSchema.safeParse({ ...badItem, discountType: "amount", discountValue: "abc" }))).toEqual({
      "items.0.quantity": "Quantidade inválida.",
      discountValue: "Valor inválido.",
    });
    const tooMuch = { ...validQuote.items[0], quantity: "100.000", unitPrice: "1.000.000,00" };
    expect(issues(quoteFormSchema.safeParse({ ...validQuote, items: [tooMuch], depositPercent: "101" }))).toEqual({
      items: "O orçamento pode somar no máximo R$ 9.999.999.999,99.",
      depositPercent: "O sinal vai até 100%.",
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

  test("sign up takes an e-mail of up to 254 characters", async () => {
    const { signUpSchema } = await import("./schemas");
    const signUp = (length: number) => {
      const email = `${"a".repeat(length - "@exemplo.test".length)}@exemplo.test`;
      return signUpSchema.safeParse({ name: "Ana", email, password: "12345678" });
    };
    expect(signUp(254).success).toBe(true);
    expect(issues(signUp(255))).toEqual({ email: "O e-mail pode ter no máximo 254 caracteres." });
  });

  test("sign in only needs a valid e-mail and a password", async () => {
    const { signInSchema } = await import("./schemas");
    expect(signInSchema.safeParse({ email: "ana@exemplo.test", password: "x" }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "ana@exemplo.test", password: "" }).success).toBe(false);
  });
});
