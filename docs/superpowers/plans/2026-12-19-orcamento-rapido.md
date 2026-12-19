# Orçamento Rápido — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web em que o prestador de serviço monta um orçamento, envia ao cliente um link público (e um PDF), e o cliente aprova pelo celular e recebe o Pix do sinal.

**Architecture:** Next.js full-stack com App Router: Server Components para leitura, Server Actions para escrita. As regras de negócio ficam em módulos TypeScript puros em `src/domain/`, testados com Vitest, sem I/O. A persistência usa Drizzle sobre libSQL, com repositórios em `src/server/repositories/` que recebem `db` como primeiro parâmetro (testes de integração usam um arquivo SQLite temporário). A autenticação usa Better Auth (e-mail e senha). A página pública `/o/[token]` não exige login.

**Tech Stack:** Next.js 16.5, React 19, TypeScript strict, Tailwind CSS 4, zod 4, Drizzle ORM 0.45 + @libsql/client 0.18, Better Auth 1.7, @react-pdf/renderer 4, qrcode, Vitest 5 + Testing Library, Playwright 1.66, tsx.

**Spec:** `C:\Claude\projetos\portfolio\_planejamento\2026-12-19-portfolio-design.md` (seções "Padrões comuns aos quatro projetos" e "Projeto 3 — Orçamento Rápido"). Fonte do Pix: *Manual de Padrões para Iniciação do Pix*, versão 2.11.0, Banco Central do Brasil, §2.5–2.6 (https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf).

## Global Constraints

- Repositório `orcamento-rapido`, público no GitHub, licença MIT.
- Código (identificadores) em inglês; interface em português (pt-BR); `README.md` em PT-BR com link para `README.en.md`.
- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`), um commit por funcionalidade pronta e com testes passando; mensagem termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Antes de cada commit, `git config user.email` não pode estar vazio (nunca inventar identidade). Push no fim de cada etapa.
- TDD. Vitest e Testing Library. Nada pode exigir Docker.
- CI no GitHub Actions: build, lint e testes em push e PR.
- README: problema que resolve, prints, como rodar em até 3 comandos, diagrama de arquitetura em Mermaid, "Decisões e trade-offs", "Próximos passos".
- UI profissional, responsiva e acessível (labels, foco visível, contraste), com Tailwind CSS. Página pública mobile first.
- Dinheiro sempre em centavos inteiros; nunca ponto flutuante em valores monetários.
- Todo dado de exemplo é fictício.
- Banco libSQL via Drizzle: arquivo SQLite local no dev e Turso no deploy, com o mesmo driver. PDF gerado no servidor. Deploy (Vercel + Turso) só documentado.
- Fora do escopo: confirmação automática de pagamento, envio de e-mail, empresas com vários usuários, NFS-e.
- Pix: BR Code estático (EMV), CRC16-CCITT implementado no projeto, testado contra o exemplo do manual do BCB; `txid` derivado do número do orçamento.

## Review Focus

1. Valores digitados no formato brasileiro (`1.234,56`, `1234,5`, `R$ 10`, `10.50`) viram centavos certos; lixo (`abc`, `1,2,3`, `-5`) é recusado com mensagem, nunca vira `NaN`. → testes em `money.test.ts` (Task 2).
2. Aprovar duas vezes (clique duplo, aba antiga) ou aprovar depois de expirar não sobrescreve quem aprovou. → `quote-status.test.ts` (Task 5) e `quotes.test.ts` (Task 6).
3. Nome e cidade com acento ou longos demais (`José da Silva Instalações Elétricas Ltda`, `São José dos Campos`) geram um payload Pix válido (ASCII, 25/15 caracteres, CRC correto). → `br-code.test.ts` (Task 4).
4. Um prestador abrindo o id de orçamento, cliente ou serviço de outro recebe 404, inclusive via Server Action. → repositórios sempre filtram por `userId`; teste em `quotes.test.ts` (Task 6).
5. Telefone do cliente em formatos variados (`(11) 98765-4321`, `+55 11 98765-4321`, `11987654321`) gera o link `wa.me/5511987654321`; telefone inválido desabilita o botão. → `phone.test.ts` (Task 3).

---

## Estrutura de arquivos

```
.github/workflows/ci.yml            lint, typecheck, unit, build, e2e
drizzle/                            migrações geradas pelo drizzle-kit
e2e/main-flow.spec.ts               fluxo completo no navegador
e2e/global-setup.ts                 migra e popula data/e2e.db
scripts/migrate.ts                  aplica migrações (lê .env.local via @next/env)
scripts/seed.ts                     dados de exemplo (prestador demo, catálogo, clientes, orçamentos)
scripts/setup.mjs                   cria .env.local com segredo aleatório se não existir
scripts/screenshots.ts              gera docs/screenshots/*.png (Playwright)
src/domain/money.ts                 centavos: formatar, interpretar, multiplicar e arredondar
src/domain/quote-calc.ts            subtotal, desconto, total, sinal
src/domain/documents.ts             CPF/CNPJ (inclui CNPJ alfanumérico): validar e formatar
src/domain/pix-key.ts               tipos de chave Pix: validar e normalizar
src/domain/phone.ts                 telefone BR, link wa.me, mensagem do WhatsApp
src/domain/dates.ts                 fuso America/Sao_Paulo: fim do dia, mês, formatação
src/domain/quote-status.ts          máquina de estados do orçamento
src/domain/pix/crc16.ts             CRC16-CCITT (poly 0x1021, init 0xFFFF)
src/domain/pix/br-code.ts           montar e ler payload EMV do Pix estático
src/domain/schemas.ts               schemas zod dos formulários (cliente e servidor)
src/db/schema.ts                    tabelas Drizzle (Better Auth + domínio)
src/db/client.ts                    cliente libSQL + instância Drizzle (`db`, tipo `Db`)
src/server/auth.ts                  configuração Better Auth
src/server/session.ts               requireUser()
src/server/repositories/*.ts        profiles, services, clients, quotes
src/server/actions/*.ts             Server Actions finas (validam, chamam repositório, revalidam)
src/server/quote-view.ts            monta QuoteView (dados de exibição do orçamento)
src/pdf/quote-document.tsx          documento @react-pdf
src/pdf/render-quote-pdf.ts         renderQuotePdf(view): Promise<Buffer>
src/test/db.ts                      createTestDb(): SQLite temporário com migrações
src/components/ui/*.tsx             Button, Input, Field, Card, Badge, Select, Textarea
src/components/*.tsx                StatusBadge, QuoteForm, CopyButton, PixPanel, ...
src/app/...                         rotas (ver tasks)
```

---

### Task 1: Scaffold, Vitest e CI

**Files:**
- Create: projeto via `create-next-app` (TypeScript, Tailwind, ESLint, App Router, `src/`, alias `@/*`, sem git), `vitest.config.ts`, `LICENSE` (MIT), `.env.example`, `.github/workflows/ci.yml`, `src/domain/smoke.test.ts` (removido na Task 2)
- Modify: `package.json` (scripts), `tsconfig.json` (strict já vem ligado)

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes` dentro de `orcamento-rapido/`; depois `git init -b main`.
- [ ] **Step 2:** Instalar dependências: `drizzle-orm @libsql/client better-auth zod @react-pdf/renderer qrcode` e dev `drizzle-kit vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @playwright/test tsx @types/qrcode`.
- [ ] **Step 3:** `vitest.config.ts`: plugin react, `resolve.alias['@'] = src`, `test.include = ['src/**/*.test.{ts,tsx}']`, ambiente `node` (componentes usam `// @vitest-environment jsdom`).
- [ ] **Step 4:** Scripts: `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`, `e2e` (`playwright test`), `db:generate` (`drizzle-kit generate`), `db:migrate` (`tsx scripts/migrate.ts`), `db:seed` (`tsx scripts/seed.ts`), `setup` (`node scripts/setup.mjs && npm run db:migrate && npm run db:seed`), `screenshots`.
- [ ] **Step 5:** `.env.example` com `DATABASE_URL=file:./data/dev.db`, `DATABASE_AUTH_TOKEN=`, `BETTER_AUTH_SECRET=`, `APP_URL=http://localhost:3000`. `data/` no `.gitignore`.
- [ ] **Step 6:** CI (`ubuntu-latest`, Node 26, cache npm): `npm ci` → `lint` → `typecheck` → `test` → `build`. Variáveis de ambiente de CI no job. (O passo e2e entra na Task 13.)
- [ ] **Step 7:** Rodar `npm run lint && npm run typecheck && npm test && npm run build`. Esperado: tudo verde (smoke test `expect(1+1).toBe(2)`).
- [ ] **Step 8:** Commit `chore: scaffold Next.js app with Vitest and CI`.

### Task 2: Dinheiro e cálculo do orçamento

**Files:** Create `src/domain/money.ts`, `src/domain/money.test.ts`, `src/domain/quote-calc.ts`, `src/domain/quote-calc.test.ts`

**Interfaces — Produces:**
- `formatBRL(cents: number): string`
- `parseBRL(input: string): number | null` — centavos; `null` se inválido ou negativo
- `parseQuantity(input: string): number | null` — milésimos (`quantityMilli`), até 3 casas
- `formatQuantity(milli: number): string` — `1500 → "1,5"`
- `parsePercent(input: string): number | null` — pontos-base (0–10000), até 2 casas
- `formatPercent(bps: number): string` — `1250 → "12,5%"`
- `lineTotalCents(quantityMilli: number, unitPriceCents: number): number` — `round_half_up(q × p / 1000)` com `BigInt`
- `type Discount = { type: 'percent'; basisPoints: number } | { type: 'amount'; cents: number } | null`
- `calcQuoteTotals(input: { items: { quantityMilli: number; unitPriceCents: number }[]; discount: Discount; depositPercent: number }): { lineTotals: number[]; subtotalCents: number; discountCents: number; totalCents: number; depositCents: number }`

- [ ] **Step 1: testes que falham**

```ts
expect(formatBRL(123456)).toBe('R$\u00a01.234,56');
expect(formatBRL(0)).toBe('R$\u00a00,00');
expect(parseBRL('1.234,56')).toBe(123456);
expect(parseBRL('1234,5')).toBe(123450);
expect(parseBRL('R$ 10')).toBe(1000);
expect(parseBRL('10.50')).toBe(1050);   // ponto + 1–2 dígitos no fim = decimal
expect(parseBRL('1.234')).toBe(123400); // ponto + 3 dígitos = milhar (pt-BR)
expect(parseBRL('0,99')).toBe(99);
for (const bad of ['', 'abc', '1,2,3', '-5', '1,234']) expect(parseBRL(bad)).toBeNull();
expect(parseQuantity('1,5')).toBe(1500);
expect(parseQuantity('0,333')).toBe(333);
expect(parseQuantity('0,0001')).toBeNull();
expect(parsePercent('12,5')).toBe(1250);
expect(parsePercent('100,01')).toBeNull();
expect(lineTotalCents(1500, 1850)).toBe(2775);
expect(lineTotalCents(333, 100)).toBe(33);
expect(lineTotalCents(1005, 199)).toBe(200); // 199,995 → meio para cima
const items = [{ quantityMilli: 2000, unitPriceCents: 8500 }, { quantityMilli: 1500, unitPriceCents: 1850 }];
expect(calcQuoteTotals({ items, discount: { type: 'percent', basisPoints: 1000 }, depositPercent: 30 }))
  .toEqual({ lineTotals: [17000, 2775], subtotalCents: 19775, discountCents: 1978, totalCents: 17797, depositCents: 5339 });
expect(calcQuoteTotals({ items, discount: { type: 'amount', cents: 5000 }, depositPercent: 50 }).depositCents).toBe(7388);
expect(calcQuoteTotals({ items, discount: { type: 'amount', cents: 999999 }, depositPercent: 30 }))
  .toMatchObject({ discountCents: 19775, totalCents: 0, depositCents: 0 }); // desconto limitado ao subtotal
expect(calcQuoteTotals({ items: [], discount: null, depositPercent: 0 }).totalCents).toBe(0);
```

- [ ] **Step 2:** `npx vitest run src/domain` → FAIL (módulos não existem).
- [ ] **Step 3:** Implementar. `formatBRL` usa `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` sobre `cents / 100` (só exibição). Interpretação por regex sobre string, sem `parseFloat`.
- [ ] **Step 4:** `npx vitest run src/domain` → PASS. Remover `smoke.test.ts`.
- [ ] **Step 5:** Commit `feat: money helpers and quote totals in integer cents`.

### Task 3: Documentos, chave Pix e WhatsApp

**Files:** Create `src/domain/documents.ts`, `src/domain/pix-key.ts`, `src/domain/phone.ts` e os `*.test.ts` correspondentes.

**Interfaces — Produces:**
- `isValidCpf(raw: string): boolean`, `isValidCnpj(raw: string): boolean` (aceita CNPJ alfanumérico)
- `normalizeDocument(raw: string): { type: 'cpf' | 'cnpj'; value: string } | null` — só dígitos/maiúsculas
- `formatDocument(value: string): string`
- `type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp'`; `PIX_KEY_TYPES` com rótulos pt-BR
- `normalizePixKey(type: PixKeyType, raw: string): { ok: true; key: string } | { ok: false; error: string }`
- `normalizeBrazilianPhone(raw: string): string | null` — `55` + DDD + número (10 ou 11 dígitos nacionais)
- `formatPhone(digits: string): string` — `5511987654321 → "(11) 98765-4321"`
- `whatsappLink(phoneDigits: string, message: string): string`
- `quoteWhatsappMessage(input: { clientName: string; businessName: string; quoteNumber: string; totalCents: number; validUntil: Date | null; url: string }): string`

CNPJ alfanumérico (Receita Federal, formato vigente desde jul/2026): 12 posições `[0-9A-Z]` + 2 DV numéricos; valor de cada caractere = código ASCII − 48 (`'0'..'9'` → 0–9, `'A'` → 17 … `'Z'` → 42); pesos e módulo 11 iguais aos do CNPJ numérico.

- [ ] **Step 1: testes que falham**

```ts
expect(isValidCpf('123.456.789-09')).toBe(true);
expect(isValidCpf('12345678900')).toBe(false);     // formato do manual BCB, DV inválido
expect(isValidCpf('111.111.111-11')).toBe(false);
expect(isValidCnpj('00.038.166/0001-05')).toBe(true);  // exemplo do manual BCB
expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);  // CNPJ alfanumérico do manual BCB
expect(isValidCnpj('00038166000106')).toBe(false);
expect(isValidCnpj('11111111111111')).toBe(false);
expect(formatDocument('12345678909')).toBe('123.456.789-09');
expect(formatDocument('12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
expect(normalizePixKey('cpf', '123.456.789-09')).toEqual({ ok: true, key: '12345678909' });
expect(normalizePixKey('cnpj', '12.abc.345/01de-35')).toEqual({ ok: true, key: '12ABC34501DE35' });
expect(normalizePixKey('email', ' Fulano@Example.com ')).toEqual({ ok: true, key: 'fulano@example.com' });
expect(normalizePixKey('phone', '(61) 91234-5678')).toEqual({ ok: true, key: '+5561912345678' });
expect(normalizePixKey('evp', '123E4567-E12B-12D1-A456-426655440000')).toEqual({ ok: true, key: '123e4567-e12b-12d1-a456-426655440000' });
expect(normalizePixKey('phone', '(61) 3123-4567').ok).toBe(false); // chave telefone exige celular
expect(normalizePixKey('cpf', '12345678900').ok).toBe(false);
for (const raw of ['(11) 98765-4321', '+55 11 98765-4321', '11987654321']) expect(normalizeBrazilianPhone(raw)).toBe('5511987654321');
expect(normalizeBrazilianPhone('1133334444')).toBe('551133334444');
expect(normalizeBrazilianPhone('123')).toBeNull();
expect(whatsappLink('5511987654321', 'Olá, tudo bem?')).toBe('https://wa.me/5511987654321?text=Ol%C3%A1%2C%20tudo%20bem%3F');
// mensagem contém nome, número, total formatado, validade dd/mm/aaaa e URL
```

- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** rodar → PASS.
- [ ] **Step 5:** Commit `feat: CPF/CNPJ (alphanumeric), Pix key and WhatsApp helpers`.

### Task 4: Pix BR Code estático

**Files:** Create `src/domain/pix/crc16.ts`, `src/domain/pix/br-code.ts` e testes.

**Interfaces — Produces:**
- `crc16Ccitt(data: string): number` (poly 0x1021, init 0xFFFF, sem reflexão, sem XOR final)
- `crc16Hex(data: string): string` — 4 dígitos hexadecimais maiúsculos
- `buildStaticPixPayload(input: { key: string; merchantName: string; merchantCity: string; amountCents?: number; txid?: string; description?: string }): string`
- `parseEmv(payload: string): Map<string, string>` (um nível de TLV; usar de novo para subcampos)
- `pixTxid(quoteNumber: number): string` — `42 → "ORC000042"`
- `toEmvText(raw: string, max: number): string` — remove acentos (NFD), mantém ASCII imprimível, corta e apara

Montagem (manual §2.6): `00`=`01`; `26` = `00 br.gov.bcb.pix` + `01 chave` + (`02 infoAdicional`, se couber nos 99 do template); `52`=`0000`; `53`=`986`; `54`=valor `"1500.00"` (omitido sem valor); `58`=`BR`; `59`=nome (≤25); `60`=cidade (≤15); `62` = `05 txid` (`***` sem txid; senão ≤25 `[A-Za-z0-9]`, senão lança erro); `63` = CRC calculado sobre tudo, incluindo `"6304"`. O campo `01` (ponto de iniciação) é omitido, como no exemplo oficial.

- [ ] **Step 1: testes que falham**

```ts
const OFFICIAL = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
expect(crc16Hex('123456789')).toBe('29B1');                       // valor de verificação do CRC-16/CCITT-FALSE
expect(crc16Hex(OFFICIAL.slice(0, -4))).toBe('1D3D');            // exemplo do manual BCB §2.6.3
expect(buildStaticPixPayload({ key: '123e4567-e12b-12d1-a456-426655440000', merchantName: 'Fulano de Tal', merchantCity: 'BRASILIA' })).toBe(OFFICIAL);
const p = buildStaticPixPayload({ key: '+5561912345678', merchantName: 'José da Silva Instalações Elétricas Ltda', merchantCity: 'São José dos Campos', amountCents: 150000, txid: 'ORC000042' });
const f = parseEmv(p);
expect(f.get('54')).toBe('1500.00');
expect(f.get('59')).toBe('Jose da Silva Instalacoes');
expect(f.get('60')).toBe('Sao Jose dos Ca');
expect(parseEmv(f.get('62')!).get('05')).toBe('ORC000042');
expect(crc16Hex(p.slice(0, -4))).toBe(p.slice(-4));
expect(() => buildStaticPixPayload({ key: 'x', merchantName: 'A', merchantCity: 'B', txid: 'ORC-42' })).toThrow();
expect(() => buildStaticPixPayload({ key: 'x', merchantName: 'A', merchantCity: 'B', txid: 'A'.repeat(26) })).toThrow();
expect(pixTxid(42)).toBe('ORC000042');
// description longa é cortada para o template 26 não passar de 99 caracteres
```

- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: static Pix BR Code with CRC16-CCITT`.

### Task 5: Datas e máquina de estados

**Files:** Create `src/domain/dates.ts`, `src/domain/quote-status.ts` e testes.

**Interfaces — Produces:**
- `TIME_ZONE = 'America/Sao_Paulo'`
- `endOfDayInZone(date: Date, addDays = 0): Date` · `monthRange(now: Date): { start: Date; end: Date }` (fim exclusivo) · `formatDateBR(d: Date): string` · `formatDateTimeBR(d: Date): string` · `monthNameBR(now: Date): string`
- `computeExpiresAt(sentAt: Date, validityDays: number): Date` = fim do dia (São Paulo) de `sentAt + validityDays`
- `type StoredQuoteStatus = 'draft' | 'sent' | 'viewed' | 'approved' | 'changes_requested' | 'paid'`; `type QuoteStatus = StoredQuoteStatus | 'expired'` (expirado é derivado, nunca gravado); `STATUS_LABELS` pt-BR
- `type QuoteState = { status: StoredQuoteStatus; validityDays: number; expiresAt: Date | null }`
- `effectiveStatus(q: QuoteState, now: Date): QuoteStatus`
- `class QuoteTransitionError extends Error { code: 'not_allowed' | 'expired' | 'invalid_input' }`
- Transições puras, devolvem o patch a gravar: `markSent(q, now)`, `recordView(q, now) → patch | null`, `approve(q, name, now)`, `requestChanges(q, message, now)`, `markPaid(q, now)`, `afterEdit(q, now)`, `canEdit(q, now): boolean`

Regras: enviar vale para `draft`, `changes_requested` e expirado; visualizar só muda `sent` não expirado; aprovar e pedir ajuste exigem status efetivo `sent` ou `viewed` (nome 2–100, mensagem 3–1000, aparados); pago exige `approved`; editar: `draft` continua rascunho; `sent`/`viewed`/`changes_requested`/expirado voltam para `sent` com nova validade e `viewedAt = null`; `approved`/`paid` não editam.

- [ ] **Step 1: testes que falham**

```ts
expect(computeExpiresAt(new Date('2026-12-19T15:00:00Z'), 15).toISOString()).toBe('2027-01-04T02:59:59.999Z');
expect(monthRange(new Date('2026-12-19T15:00:00Z'))).toEqual({ start: new Date('2026-12-01T03:00:00.000Z'), end: new Date('2027-01-01T03:00:00.000Z') });
expect(monthRange(new Date('2027-01-01T01:00:00Z')).start.toISOString()).toBe('2026-12-01T03:00:00.000Z'); // 31/12 22h em SP
expect(formatDateBR(new Date('2027-01-04T02:59:59.999Z'))).toBe('03/01/2027');
const t = new Date('2027-01-04T02:59:59.999Z');
expect(effectiveStatus({ status: 'sent', validityDays: 15, expiresAt: t }, t)).toBe('sent');
expect(effectiveStatus({ status: 'viewed', validityDays: 15, expiresAt: t }, new Date(t.getTime() + 1))).toBe('expired');
expect(effectiveStatus({ status: 'approved', validityDays: 15, expiresAt: t }, new Date(t.getTime() + 1))).toBe('approved');
// markSent(draft) → { status: 'sent', sentAt: now, expiresAt: computeExpiresAt(now, 15) }
// recordView(sent) → { status: 'viewed', viewedAt: now }; recordView(viewed | approved | expirado) → null
// approve(viewed, '  Carla Mendes ', now) → { status: 'approved', approvedAt: now, approvedByName: 'Carla Mendes' }
// approve(expirado) lança code 'expired'; approve(approved) lança 'not_allowed'; approve(sent, ' ') lança 'invalid_input'
// requestChanges(sent, 'Trocar o disjuntor', now) → { status: 'changes_requested', changesRequestedAt: now, changesRequestMessage: 'Trocar o disjuntor' }
// markPaid(approved) → { status: 'paid', paidAt: now }; markPaid(sent) lança
// afterEdit(changes_requested) → { status: 'sent', sentAt: now, expiresAt: …, viewedAt: null }; afterEdit(draft) → {}; afterEdit(paid) lança
```

- [ ] **Step 2:** FAIL. **Step 3:** implementar (offset do fuso via `Intl.DateTimeFormat(..., { timeZoneName: 'longOffset' })`, sem supor UTC−3 fixo). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: quote status machine with Sao Paulo time zone`.

### Task 6: Banco, schemas zod e repositórios

**Files:**
- Create: `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `drizzle/*` (gerado), `scripts/migrate.ts`, `src/test/db.ts`, `src/domain/schemas.ts`, `src/domain/schemas.test.ts`, `src/server/repositories/{profiles,services,clients,quotes}.ts`, `src/server/repositories/quotes.test.ts`, `src/server/repositories/catalog.test.ts`

**Tabelas** (timestamps `integer` em `timestamp_ms`, ids `text` com `crypto.randomUUID()`):
- Better Auth: `user`, `session`, `account`, `verification` (schema oficial do Better Auth para Drizzle/SQLite).
- `provider_profile`: `userId` (PK, FK user, cascade), `businessName`, `document`, `documentType`, `phone`, `city`, `pixKey`, `pixKeyType`, `logoDataUrl` (null), `nextQuoteNumber` (default 1), `createdAt`, `updatedAt`.
- `service`: `id`, `userId`, `name`, `unit`, `defaultPriceCents`, `createdAt`.
- `client`: `id`, `userId`, `name`, `whatsapp` (null), `email` (null), `createdAt`.
- `quote`: `id`, `userId`, `number` (único por `userId`), `clientId` (FK restrict), `publicToken` (único), `status`, `discountType` (`'percent' | 'amount' | null`), `discountValue`, `validityDays`, `depositPercent`, `terms`, `subtotalCents`, `discountCents`, `totalCents`, `depositCents`, `createdAt`, `updatedAt`, `sentAt`, `expiresAt`, `viewedAt`, `approvedAt`, `approvedByName`, `changesRequestedAt`, `changesRequestMessage`, `paidAt`.
- `quote_item`: `id`, `quoteId` (FK cascade), `position`, `serviceId` (FK set null), `description`, `unit`, `quantityMilli`, `unitPriceCents`, `totalCents`.

**Interfaces — Produces:**
- `db: Db` (`src/db/client.ts`; `DATABASE_URL` + `DATABASE_AUTH_TOKEN`), `createDb(url: string, authToken?: string): Db`
- `createTestDb(): Promise<{ db: Db; cleanup(): Promise<void> }>` — arquivo em `os.tmpdir()` (`:memory:` perde dados após transação no libSQL)
- Schemas zod (aceitam strings do formulário, devolvem valores normalizados): `profileSchema`, `serviceSchema`, `clientSchema`, `quoteFormSchema` → `QuoteInput = { clientId; items: { serviceId: string | null; description; unit; quantityMilli; unitPriceCents }[]; discount: Discount; validityDays; depositPercent; terms }`, `approveSchema` (`name`), `changesSchema` (`message`)
- `quotes.ts`: `createQuote(db, userId, input: QuoteInput, now) → Quote`, `updateQuote(db, userId, id, input, now)` (aplica `afterEdit`), `getQuoteForOwner(db, userId, id) → QuoteWithRelations | null`, `listQuotes(db, userId, { status?: QuoteStatus }, now)`, `countByStatus(db, userId, now): Record<QuoteStatus, number>`, `approvedTotalForMonth(db, userId, now): number`, `getQuoteByToken(db, token) → QuoteWithRelations | null` (nunca devolve rascunho), `sendQuote`, `markQuotePaid`, `deleteDraft` (por dono), `recordViewByToken`, `approveByToken`, `requestChangesByToken`
- `effectiveStatusSql(now: Date)` — `CASE WHEN status IN ('sent','viewed') AND expires_at < now THEN 'expired' ELSE status END`, usado em filtro e contagem
- `profiles.ts`: `getProfile(db, userId)`, `upsertProfile(db, userId, data)`; `services.ts` / `clients.ts`: `list…`, `create…`, `update…`, `delete…` sempre com `userId`

- [ ] **Step 1: testes que falham** (`schemas.test.ts`): `quoteFormSchema` recusa desconto em R$ maior que o subtotal ("Desconto maior que o subtotal"), aceita `{ quantity: '1,5', unitPrice: '18,50' }` → `{ quantityMilli: 1500, unitPriceCents: 1850 }`, recusa 0 itens e `depositPercent` 101; `profileSchema` recusa CNPJ inválido e chave Pix incompatível com o tipo.
- [ ] **Step 2: testes que falham** (`quotes.test.ts`, com `createTestDb`):
  - números sequenciais por prestador: 1, 2 para A e 1 para B;
  - `createQuote` grava os totais calculados no servidor (itens da Task 2 + 10% → `totalCents` 17797, `depositCents` 5339) e um `publicToken` com ≥ 32 caracteres;
  - `getQuoteForOwner(db, outroUserId, id)` → `null`; `updateQuote` de outro dono lança;
  - `listQuotes({ status: 'expired' })` traz o enviado com `expiresAt` no passado, e `{ status: 'sent' }` não traz;
  - `countByStatus` bate com `effectiveStatus` de cada linha;
  - `approvedTotalForMonth` soma `approved` + `paid` com `approvedAt` no mês de São Paulo e ignora o mês anterior;
  - `getQuoteByToken` de rascunho → `null`;
  - `approveByToken` duas vezes: a segunda lança `QuoteTransitionError` e `approvedByName` continua o primeiro.
- [ ] **Step 3:** FAIL. **Step 4:** implementar schema → `npm run db:generate` → repositórios. **Step 5:** PASS.
- [ ] **Step 6:** Commit `feat: database schema, validation schemas and repositories`.

### Task 7: Autenticação

**Files:** Create `src/server/auth.ts`, `src/server/session.ts`, `src/app/api/auth/[...all]/route.ts`, `src/server/actions/auth.ts`, `src/app/(auth)/entrar/page.tsx`, `src/app/(auth)/cadastro/page.tsx`, `src/app/(auth)/layout.tsx`, `src/components/ui/*`, `src/app/page.tsx` (apresentação + CTA)

**Interfaces — Produces:** `auth` (Better Auth: `drizzleAdapter(db, { provider: 'sqlite' })`, `emailAndPassword: { enabled: true, minPasswordLength: 8 }`, plugin `nextCookies()`), `requireUser(): Promise<{ id: string; name: string; email: string }>` (redireciona para `/entrar`), actions `signUp`, `signIn`, `signOut` com erros traduzidos (e-mail já cadastrado, e-mail ou senha incorretos).

- [ ] **Step 1:** Implementar; `painel/layout.tsx` chama `requireUser()` e, sem perfil, redireciona para `/painel/perfil`.
- [ ] **Step 2:** Verificar no navegador: cadastro → painel; sair → `/entrar`; senha errada mostra a mensagem; `/painel` sem sessão redireciona.
- [ ] **Step 3:** `lint`, `typecheck`, `test` verdes. Commit `feat: email and password auth with Better Auth`.

### Task 8: Dados de exemplo (seed)

**Files:** Create `scripts/seed.ts`, `scripts/setup.mjs`, `src/server/seed-data.ts`, `src/server/seed-data.test.ts`

- [ ] **Step 1: teste que falha:** o CNPJ e a chave Pix do prestador demo são válidos (`isValidCnpj`, `normalizePixKey('evp', …).ok`), há orçamentos em todos os status (`draft`, `sent`, `viewed`, `approved`, `changes_requested`, `paid` e um que fica expirado), e ao menos um aprovado no mês corrente.
- [ ] **Step 2:** implementar. Prestador demo `demo@orcamento-rapido.example` / `demo1234` (senha com o hash do Better Auth), "Elétrica Duarte", São Paulo, chave aleatória (EVP) fictícia; 8 serviços de eletricista; 6 clientes fictícios; 9 orçamentos com datas relativas a "agora" e totais calculados por `calcQuoteTotals`. Rodar de novo apaga e recria só o usuário demo.
- [ ] **Step 3:** `npm run setup` cria `.env.local` (segredo aleatório), migra e popula. PASS no teste.
- [ ] **Step 4:** Commit `feat: demo seed data`.

### Task 9: Perfil, catálogo e clientes

**Files:** Create `src/app/painel/layout.tsx` (navegação), `src/app/painel/perfil/page.tsx`, `src/app/painel/catalogo/page.tsx`, `src/app/painel/clientes/page.tsx`, `src/server/actions/{profile,services,clients}.ts`, componentes de formulário.

- [ ] **Step 1:** Perfil: nome/empresa, CPF/CNPJ (validado), telefone, cidade, tipo + chave Pix (validada), logo PNG/JPEG até 300 KB guardado como data URL (com "remover logo").
- [ ] **Step 2:** Catálogo (nome, unidade, preço padrão) e clientes (nome, WhatsApp, e-mail): listar, criar, editar, excluir; cliente com orçamentos não pode ser excluído (mensagem).
- [ ] **Step 3:** Verificar no navegador com o usuário demo; erros de validação aparecem junto do campo, com `aria-invalid` e `aria-describedby`.
- [ ] **Step 4:** Commit `feat: provider profile, service catalog and clients`.

### Task 10: Criar e editar orçamento, detalhe e envio

**Files:** Create `src/components/quote-form.tsx`, `src/components/quote-form.test.tsx`, `src/app/painel/orcamentos/novo/page.tsx`, `src/app/painel/orcamentos/[id]/page.tsx`, `src/app/painel/orcamentos/[id]/editar/page.tsx`, `src/server/actions/quotes.ts`, `src/server/quote-view.ts`, `src/components/{status-badge,copy-button,quote-summary}.tsx`, `src/lib/app-url.ts`

**Interfaces — Produces:** `buildQuoteView(q: QuoteWithRelations, now: Date, appUrl: string): QuoteView` (status efetivo, `publicUrl = appUrl + '/o/' + token`, número `"0042"`, prestador, cliente, itens, totais, datas). `getAppUrl(): Promise<string>` (`APP_URL` ou cabeçalhos da requisição).

- [ ] **Step 1: teste de componente que falha** (`quote-form.test.tsx`, jsdom): adicionar "Instalação de tomada" (R$ 85,00) do catálogo, quantidade `2` → subtotal `R$ 170,00`; desconto `10` % → total `R$ 153,00`; sinal 30% → `R$ 45,90`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar `QuoteForm` (cliente, itens do catálogo ou avulsos, desconto em % ou R$, validade em dias, condições, % de sinal, resumo ao vivo com as funções de `src/domain`); a action envia o estado como JSON, valida com `quoteFormSchema` e recalcula os totais no servidor. **Step 4:** PASS.
- [ ] **Step 5:** Detalhe: linha do tempo (criado, enviado, visualizado, ajuste, aprovado, pago), mensagem de ajuste em destaque, ações por status: rascunho → Editar / Enviar ao cliente / Baixar PDF / Excluir; enviado/visualizado → Copiar link / Enviar pelo WhatsApp (`wa.me`, desabilitado sem WhatsApp válido) / Baixar PDF / Editar; ajuste solicitado ou expirado → Editar e reenviar; aprovado → Marcar como pago.
- [ ] **Step 6:** Verificar no navegador: criar → enviar → copiar link. Commit `feat: create, edit and send quotes`.

### Task 11: Painel com filtros

**Files:** Create/Modify `src/app/painel/page.tsx`, `src/components/{status-filter,quote-list,stat-card}.tsx`

- [ ] **Step 1:** Cartões: "Aprovado em <mês>" (`approvedTotalForMonth`), "Aguardando resposta" (enviado + visualizado), "Ajustes pedidos". Filtro por status via `?status=` com contagem por status (`countByStatus`); lista com nº, cliente, total, status, atualização; estado vazio com CTA.
- [ ] **Step 2:** Verificar com o seed. Commit `feat: provider dashboard with status filters and monthly total`.

### Task 12: Página pública, aprovação e Pix do sinal

**Files:** Create `src/app/o/[token]/page.tsx`, `src/server/actions/public-quote.ts`, `src/components/{record-view,approve-form,changes-form,pix-panel}.tsx`

- [ ] **Step 1:** Página mobile first com a marca do prestador (logo ou monograma), itens, totais, sinal, condições e validade; `robots: noindex`; rascunho ou token inexistente → 404.
- [ ] **Step 2:** "Visualizado" é registrado por `<RecordView>` (client component chama a action em `useEffect`), não no render do servidor: o WhatsApp busca a URL para gerar a prévia do link e marcaria o orçamento como visto. O dono logado não conta como visualização.
- [ ] **Step 3:** "Aprovar" pede o nome; "Pedir ajuste" pede a mensagem; as actions recebem o token, validam com zod e tratam `QuoteTransitionError` com mensagem amigável.
- [ ] **Step 4:** Aprovado e sinal > 0 → `PixPanel`: QR Code (SVG do `qrcode`, com texto alternativo), copia-e-cola com botão Copiar, valor do sinal. Expirado → aviso + link de WhatsApp para o prestador. Pago → confirmação.
- [ ] **Step 5:** Verificar no tamanho mobile do navegador embutido. Commit `feat: public quote page with approval and Pix deposit`.

### Task 13: PDF e teste end-to-end

**Files:** Create `src/pdf/quote-document.tsx`, `src/pdf/render-quote-pdf.ts`, `src/pdf/render-quote-pdf.test.ts`, `src/app/painel/orcamentos/[id]/pdf/route.ts`, `src/app/o/[token]/pdf/route.ts`, `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/main-flow.spec.ts`; Modify `.github/workflows/ci.yml`

- [ ] **Step 1: teste que falha:** `renderQuotePdf(view)` devolve `Buffer` que começa com `%PDF-` e tem mais de 1 KB.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (cabeçalho do prestador, cliente, tabela de itens, totais, sinal, condições, validade, link público). Rotas: dono (qualquer status) e pública (não rascunho), `Content-Disposition: attachment; filename="orcamento-0042.pdf"`. **Step 4:** PASS.
- [ ] **Step 5:** E2E (porta 3100, banco `data/e2e.db` migrado e populado no global setup): entrar como demo → novo orçamento (cliente, item do catálogo, sinal 30%) → enviar → PDF responde `application/pdf` → abrir o link público num contexto mobile (Pixel 7) → painel mostra "Visualizado" → aprovar com nome → copia-e-cola começa com `000201` e contém o valor do sinal → painel mostra "Aprovado" → marcar como pago.
- [ ] **Step 6:** CI: `npx playwright install --with-deps chromium`, `npm run e2e`, relatório como artefato em falha. Commit `feat: server-side PDF and end-to-end test of the main flow`.

### Task 14: README PT/EN com prints

**Files:** Create `README.md`, `README.en.md`, `scripts/screenshots.ts`, `docs/screenshots/*.png`

- [ ] **Step 1:** `npm run screenshots` (Playwright) gera: painel (desktop), detalhe do orçamento, página pública (375×812) e Pix após aprovação. Conferir no navegador embutido.
- [ ] **Step 2:** README: problema, prints, como rodar em 3 comandos (`npm install`, `npm run setup`, `npm run dev`), conta demo, Mermaid da arquitetura e do ciclo de status, Pix (com referência ao manual do BCB), "Decisões e trade-offs", deploy passo a passo na Vercel + Turso, "Próximos passos". `README.en.md` equivalente.
- [ ] **Step 3:** Commit `docs: README in Portuguese and English with screenshots`.

### Task 15: Publicação

- [ ] **Step 1:** Quando `gh auth status` mostrar login e `git config user.email` estiver preenchido: `gh repo create orcamento-rapido --public --source . --remote origin --description "…"`, topics, `git push -u origin main`.
- [ ] **Step 2:** `gh run watch` até o CI ficar verde; corrigir se falhar.
