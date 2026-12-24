# Orçamento Rápido (Quick Quote)

[![CI](https://github.com/Ryzn404/orcamento-rapido/actions/workflows/ci.yml/badge.svg)](https://github.com/Ryzn404/orcamento-rapido/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

🇧🇷 [Leia em português](README.md)

Quotes for Brazilian service providers: the provider builds a quote, sends a link over WhatsApp, the client approves on their phone and immediately gets the deposit as a Pix QR Code.

The UI is in Brazilian Portuguese; code and identifiers are in English.

## The problem

Electricians, designers and other freelancers in Brazil still send quotes as photos of handwritten notes, Word PDFs or loose WhatsApp messages. The client goes quiet, the provider can't tell whether they opened it, approval becomes a "go ahead" lost in the chat, and the deposit is arranged by typing a Pix key by hand.

Orçamento Rápido organizes that path:

- the provider registers a service catalog and clients once, and builds each quote in a few clicks, with totals updated live;
- the client gets a link (or the PDF), sees the quote with the provider's brand and approves it by typing their name, or asks for changes with a message;
- right after approval, the page shows the Pix QR Code and copy-and-paste code for the deposit amount;
- the dashboard shows who opened it, who approved it, what expired, and how much was approved this month.

## Screens

| Provider dashboard | Quote detail |
| --- | --- |
| ![Dashboard with status filters and the monthly approved total](docs/screenshots/painel.png) | ![Quote detail with actions and timeline](docs/screenshots/orcamento.png) |

| Public page on a phone | Deposit Pix after approval |
| --- | --- |
| <img src="docs/screenshots/publico-celular.png" alt="Public quote page on a phone, with Approve and Ask for changes" width="300"> | <img src="docs/screenshots/pix-celular.png" alt="Pix QR Code and copy-and-paste code for the deposit on a phone" width="300"> |

## Running it

You need Node.js 26 (the version used in development and CI). No Docker and no database server: the local database is a SQLite file.

```bash
npm install
npm run setup   # creates .env.local with a random secret, applies migrations and loads the demo data
npm run dev
```

Open <http://localhost:3000> and click **Entrar com a conta de demonstração** ("Sign in with the demo account"; e-mail `demo@orcamento-rapido.example`, password `demo1234`). The demo account has an electrician's profile, 8 services, 6 clients and quotes in every status. All demo data is fictional. Running `npm run setup` again resets it.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | unit, integration (temporary SQLite database) and component tests (Vitest + Testing Library) |
| `npm run e2e` | end-to-end tests with Playwright in Chromium (builds the app and serves it on port 3100 with the `data/e2e.db` database) |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |
| `npm run screenshots` | regenerates the screenshots in this README (the app must be running at `http://localhost:3000` with the demo data) |

## Features

**Provider**

- E-mail and password sign-up and sign-in.
- Profile with business name, validated CPF or CNPJ (including the new alphanumeric CNPJ), phone, city, Pix key with a validated type (CPF, CNPJ, e-mail, phone or random key) and an optional logo (PNG or JPEG up to 300 KB).
- Service catalog (name, unit, default price) and clients (name, WhatsApp, e-mail).
- Quotes with catalog or free-form items (quantity × price), discount in % or R$, validity in days, deposit percentage and terms, with a live summary.
- Public link with an unguessable token, server-side PDF, and a "Send via WhatsApp" button (a `wa.me` link with a ready-made message, no paid API).
- Dashboard with status filters, counters and the monthly approved total; a timeline for each quote.

**Client (public page, designed for phones first)**

- The quote with the provider's brand (logo or monogram), items, totals, deposit, terms and validity.
- "Aprovar" (Approve) asks for the approver's name and records date and time; "Pedir ajuste" (Ask for changes) sends a message to the provider.
- After approval: Pix QR Code and copy-and-paste code for the deposit.
- PDF download and a button to ask the provider a question on WhatsApp.

### Quote lifecycle

```mermaid
stateDiagram-v2
    state "Draft" as Draft
    state "Sent" as Sent
    state "Viewed" as Viewed
    state "Changes requested" as Changes
    state "Approved" as Approved
    state "Expired" as Expired
    state "Paid" as Paid

    [*] --> Draft
    Draft --> Sent: provider sends
    Sent --> Viewed: client opens the link for the first time
    Sent --> Approved: client approves
    Viewed --> Approved: client approves
    Sent --> Changes: client asks for changes
    Viewed --> Changes: client asks for changes
    Changes --> Sent: provider edits and resends
    Sent --> Expired: past the validity date
    Viewed --> Expired: past the validity date
    Expired --> Sent: provider edits and resends
    Approved --> Paid: provider marks as paid
    Paid --> [*]
```

"Expired" is never stored: it is derived from the validity date when reading, so no scheduled job has to run at midnight. Editing a quote that was already sent resends it with a new validity date. Approved and paid quotes can no longer be edited.

## Architecture

```mermaid
flowchart LR
    subgraph browser["Browser"]
        panel["Provider dashboard"]
        public["Public page /o/:token"]
    end

    subgraph next["Next.js 16 (App Router)"]
        proxy["proxy.ts<br/>optimistic session check"]
        rsc["Server Components<br/>reads"]
        actions["Server Actions<br/>writes"]
        routes["Route Handlers<br/>PDF and Better Auth"]
    end

    subgraph domain["src/domain (pure TypeScript, no I/O)"]
        money["money and quote-calc<br/>integer cents"]
        status["quote-status<br/>state machine"]
        pix["pix<br/>BR Code + CRC16"]
    end

    repos["Drizzle repositories<br/>always filtered by owner"]
    db[("libSQL<br/>local SQLite · Turso in production")]

    panel --> proxy --> rsc
    panel --> actions
    public --> rsc
    public --> actions
    panel --> routes
    public --> routes
    rsc --> repos
    actions --> repos
    routes --> repos
    rsc --> domain
    actions --> domain
    routes --> domain
    repos --> db
```

- **Business rules in `src/domain/`:** money, quote calculation, documents (CPF/CNPJ), Pix keys, phone numbers, São Paulo dates, the status machine and the Pix BR Code. Pure functions, tested without a database or a browser.
- **Repositories in `src/server/repositories/`:** they take the database as the first parameter and the owner id in every query. Another provider's quote, client or service id is treated as nonexistent, in pages and in Server Actions. Integration tests run against a temporary SQLite file with the real migrations.
- **Thin Server Actions:** validate with zod (the same schemas as the form), call the repository and revalidate the page. Rule violations come back as Portuguese messages.
- **Limit on wrong passwords:** within 15 minutes, 5 per e-mail from the same address, and 50 per e-mail from all addresses together. It covers both the form and the `/api/auth` route, with one count: it runs in Better Auth's hooks, because the built-in limit only covers the HTTP routes and counts in the memory of each instance. Each login holds a place while its password is checked, so that attempts sent together cannot all get through. Only a wrong password keeps the place, for 15 minutes; right logins sent at the same time wait their turn. The count is kept in the database, so it holds with several instances, and stores only a digest (HMAC) of the e-mail and the address. Someone who gets another person's password wrong on purpose locks their own address, not that person's account. Closing an account's login for everyone takes an attack from ten addresses or more, and it opens again within 15 minutes; whoever is already signed in keeps working. The answer is the same when the e-mail has no account.
- **The address, in that limit:** comes from `X-Forwarded-For`. A whole IPv6 range (/48) counts as one address; someone with both IPv4 and IPv6 counts as two. Vercel overwrites that header, so making up a value does not help. `next start` takes whatever the visitor sends: without a proxy in front that overwrites it, a new value in each request gets past the limit of 5, and one person alone can close an account's login. What still holds then is the 50 per e-mail, about 4,800 attempts a day.
- **Public page:** `/o/[token]` needs no login. The token is 32 base64url characters (192 random bits). Drafts and unknown tokens show "Orçamento não encontrado" (quote not found). The page and the PDF are `noindex`.
- **Authentication:** Better Auth with e-mail and password; sessions live in the database and the browser keeps only the cookie. `proxy.ts` only avoids rendering the dashboard without a cookie; the session is checked again next to the data (`requireUser()` in pages, actions and routes).

## The deposit Pix

Pix is Brazil's instant payment system. The QR Code and copy-and-paste code follow the **static BR Code** of the Central Bank's *Manual de Padrões para Iniciação do Pix*, version 2.11.0 ([official PDF, in Portuguese](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf)), based on EMV QRCPS-MPM. The payload is built in [`src/domain/pix/br-code.ts`](src/domain/pix/br-code.ts) and the CRC in [`src/domain/pix/crc16.ts`](src/domain/pix/crc16.ts), with no Pix library:

| ID | Field | Value |
| --- | --- | --- |
| 00 | Payload Format Indicator | `01` |
| 26 | Merchant Account Information | GUI `br.gov.bcb.pix` + the provider's Pix key (+ optional description) |
| 52 | Merchant Category Code | `0000` |
| 53 | Currency | `986` (BRL) |
| 54 | Amount | the deposit, with a dot and two decimals (`45.90`) |
| 58 | Country | `BR` |
| 59 | Merchant name | business name in ASCII, up to 25 characters |
| 60 | Merchant city | city in ASCII, up to 15 characters |
| 62 | Additional data | `05` = txid derived from the quote number (`ORC000042`) |
| 63 | CRC16 | CRC16-CCITT (polynomial `0x1021`, initial value `0xFFFF`) over the whole payload, `6304` included |

Tests check the payload and the CRC against the manual's own example (`…6304` + `1D3D`), plus names and cities with accents or too long (`José da Silva Instalações Elétricas Ltda`, `São José dos Campos`). The Pix only appears after approval and when the deposit is greater than zero.

Because a static BR Code carries no callback, nobody tells the app when the payment arrives: the provider checks their bank and clicks "Marcar como pago" (mark as paid). Automatic confirmation needs dynamic Pix through a payment provider, which is out of scope.

## Decisions and trade-offs

- **Money as integer cents.** Prices, totals and deposits are integer cents; quantities are thousandths; percentage discounts are basis points. Multiplications use `BigInt` with half-up rounding. Floating point only shows up when formatting. Input accepts Brazilian formats (`1.234,56`, `1234,5`, `R$ 10`) and rejects garbage with a message, never `NaN`.
- **Full-stack Next.js with Server Actions** instead of a separate API: one project, end-to-end types and forms that work with little client JavaScript. The cost is being more tied to Next.js. Cache Components is on: everything that depends on the request sits inside `<Suspense>`, and the rest of the page is prerendered.
- **libSQL with Drizzle:** the same driver reads a SQLite file in development and tests and Turso in production, with no Docker and no local database server. The cost is not having Postgres features (`JSONB`, extensions), which this project doesn't need. For the local file the app uses a single connection, one operation at a time: after a `SQLITE_BUSY`, the current version of the driver (0.5) silently undoes what the same connection writes.
- **Better Auth** instead of Auth.js: ready-made e-mail and password, a Drizzle adapter and database sessions, without hand-writing password hashing or session tables.
- **PDF with `@react-pdf/renderer`** instead of headless Chrome: it renders on the server, fits in a Vercel function and reuses the page's data model (`QuoteView`). The layout is written in react-pdf's own components, not HTML.
- **"Viewed" recorded by the browser**, in a client effect, not during server rendering: WhatsApp fetches the link to build a preview and would mark the quote as seen. The signed-in provider doesn't count either.
- **"Expired" derived on read** instead of written by a job: fewer moving parts, and the dashboard always shows the right status.
- **Logo stored in the database as a data URL** (up to 300 KB, PNG or JPEG only, checked by their magic bytes): no file storage service needed. With many users, object storage is the way to go (see next steps).
- **Client approval without login:** whoever has the link approves by typing their name. That is the same trust level as a "go ahead" on WhatsApp, now with a recorded name, date and time. Approving twice, or after expiry, never overwrites who approved.
- **404 inside streaming:** because the public page streams, an unknown token shows "quote not found" with `noindex`, but the HTTP response has already started with status 200. Draft content is never sent.

## Tests

- **Domain:** amounts and rounding, discount and deposit, CPF/CNPJ (including alphanumeric), Pix key types, phone numbers and WhatsApp links, São Paulo dates, status transitions, CRC16 and BR Code.
- **Integration:** repositories against a temporary SQLite database with the real migrations, including isolation between providers and repeated approvals, which never change who approved.
- **Components:** quote form, copy buttons, approval and change-request forms, the Pix panel and every state of the public page.
- **End-to-end (Playwright):** signs in as the demo user → creates a quote → sends it → downloads the PDF → opens the link on an emulated phone (Pixel 7) → the dashboard shows "Visualizado" (viewed) → approves → checks the deposit's copy-and-paste code → marks it as paid. Other tests cover the change request, values that change while the client has the page open, a new account with a logo, an expired session, too many wrong passwords, another account in the same tab, an unsaved quote that waits during a trip to other pages, a connection lost while saving, forms sent before the JavaScript loads, 320 px screens, very long texts, keyboard-only use and accessibility (axe).

On every push and pull request, GitHub Actions runs lint, typecheck and tests, and the end-to-end tests in Chromium, Firefox and an emulated iPhone (WebKit, the engine of Safari).

## Deploying to Vercel + Turso

The project targets the free plans of Vercel and Turso. The accounts are yours: this repository does not deploy by itself.

1. **Database on Turso.** Create an account at <https://turso.tech>, install the [Turso CLI](https://docs.turso.tech/cli/introduction) and run:

   ```bash
   turso db create orcamento-rapido
   turso db show orcamento-rapido --url      # libsql://orcamento-rapido-<user>.turso.io
   turso db tokens create orcamento-rapido   # access token
   ```

2. **Migrations.** On your machine, point to Turso and apply the migrations (in PowerShell, replace `export` with `$env:NAME="value"`):

   ```bash
   export DATABASE_URL="libsql://orcamento-rapido-<user>.turso.io"
   export DATABASE_AUTH_TOKEN="<token>"
   npm run db:migrate
   npm run db:seed   # optional: creates the demo account with the sample data
   ```

   Without the seed, the "Entrar com a conta de demonstração" button won't find the demo account.

3. **Vercel project.** At <https://vercel.com/new>, import the GitHub repository (Next.js is detected) and set the environment variables:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | the `libsql://…` URL from step 1 |
   | `DATABASE_AUTH_TOKEN` | the token from step 1 |
   | `BETTER_AUTH_SECRET` | a random secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
   | `APP_URL` | the app's address, e.g. `https://orcamento-rapido.vercel.app` |

4. **Deploy.** Click *Deploy*. If the final address differs (a custom domain, for example), update `APP_URL` and redeploy: it is used in the links sent to clients and in the auth configuration.

## Next steps

- Dynamic Pix through a payment provider, with automatic payment confirmation by webhook.
- Sending the quote and notifications (viewed, approved, changes requested) by e-mail.
- Logo in object storage (Vercel Blob or S3) instead of a data URL in the database.
- Quote version history, so the client can see what changed after a revision.
- Companies with several users and permissions.
- Issuing service invoices (NFS-e) from paid quotes.
- Duplicating quotes and reusable terms templates.

## License

[MIT](LICENSE)
