# Orçamento Rápido

[![CI](https://github.com/Ryzn404/orcamento-rapido/actions/workflows/ci.yml/badge.svg)](https://github.com/Ryzn404/orcamento-rapido/actions/workflows/ci.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)

🇺🇸 [Read in English](README.en.md)

Orçamentos para prestadores de serviço: o prestador monta o orçamento, manda um link pelo WhatsApp, o cliente aprova pelo celular e já recebe o Pix do sinal.

## O problema

Eletricistas, designers e outros autônomos ainda mandam orçamento em foto de papel, PDF feito no Word ou mensagem solta no WhatsApp. O cliente some, o prestador não sabe se ele abriu, a aprovação fica num "pode fazer" perdido na conversa e o sinal é combinado na hora, digitando chave Pix.

O Orçamento Rápido organiza esse caminho:

- o prestador cadastra catálogo e clientes uma vez e monta cada orçamento em poucos cliques, com o total calculado enquanto digita;
- o cliente recebe um link (ou o PDF), vê o orçamento com a marca do prestador e aprova informando o nome, ou pede um ajuste com uma mensagem;
- assim que aprova, aparece o QR Code Pix e o copia-e-cola com o valor do sinal;
- o painel mostra quem abriu, quem aprovou, o que expirou e quanto foi aprovado no mês.

## Telas

| Painel do prestador | Orçamento no painel |
| --- | --- |
| ![Painel com filtros por status e total aprovado no mês](docs/screenshots/painel.png) | ![Detalhe do orçamento com ações e linha do tempo](docs/screenshots/orcamento.png) |

| Página pública no celular | Pix do sinal depois da aprovação |
| --- | --- |
| <img src="docs/screenshots/publico-celular.png" alt="Página pública do orçamento no celular, com botões Aprovar e Pedir ajuste" width="300"> | <img src="docs/screenshots/pix-celular.png" alt="QR Code Pix e copia-e-cola do sinal no celular" width="300"> |

## Como rodar

Precisa do Node.js 26 (a versão usada no desenvolvimento e no CI). Não precisa de Docker nem de banco instalado: o banco local é um arquivo SQLite.

```bash
npm install
npm run setup   # cria .env.local com um segredo aleatório, aplica as migrações e carrega os dados de exemplo
npm run dev
```

Abra <http://localhost:3000> e clique em **Entrar com a conta de demonstração** (e-mail `demo@orcamento-rapido.example`, senha `demo1234`). A conta tem o perfil da "Elétrica Duarte", 8 serviços, 6 clientes e orçamentos em todos os status. Todos os dados de exemplo são fictícios. Rodar `npm run setup` de novo volta os dados de exemplo ao estado inicial.

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `npm test` | testes unitários, de integração (banco SQLite temporário) e de componentes (Vitest + Testing Library) |
| `npm run e2e` | testes end-to-end com Playwright no Chromium (gera o build e sobe o app na porta 3100 com o banco `data/e2e.db`) |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |
| `npm run screenshots` | refaz os prints deste README (o app precisa estar rodando em `http://localhost:3000` com os dados de exemplo) |

## Funcionalidades

**Prestador**

- Cadastro e login com e-mail e senha.
- Perfil com nome do negócio, CPF ou CNPJ validado (inclusive o CNPJ alfanumérico), telefone, cidade, chave Pix com o tipo validado (CPF, CNPJ, e-mail, telefone ou aleatória) e logo opcional (PNG ou JPEG até 300 KB).
- Catálogo de serviços (nome, unidade, preço padrão) e clientes (nome, WhatsApp, e-mail).
- Orçamento com itens do catálogo ou avulsos (quantidade × preço), desconto em % ou R$, validade em dias, percentual de sinal e condições, com resumo ao vivo.
- Link público com token não adivinhável, PDF gerado no servidor e botão "Enviar pelo WhatsApp" (link `wa.me` com a mensagem pronta, sem API paga).
- Painel com filtros por status, contadores e total aprovado no mês; linha do tempo de cada orçamento.

**Cliente (página pública, pensada primeiro para o celular)**

- Orçamento com a marca do prestador (logo ou monograma), itens, totais, sinal, condições e validade.
- "Aprovar" pede o nome de quem aprova e grava data e hora; "Pedir ajuste" envia uma mensagem ao prestador.
- Depois da aprovação: QR Code Pix e copia-e-cola com o valor do sinal.
- Download do PDF e botão para tirar dúvida com o prestador no WhatsApp.

### Ciclo de vida do orçamento

```mermaid
stateDiagram-v2
    state "Rascunho" as Rascunho
    state "Enviado" as Enviado
    state "Visualizado" as Visualizado
    state "Ajuste solicitado" as Ajuste
    state "Aprovado" as Aprovado
    state "Expirado" as Expirado
    state "Pago" as Pago

    [*] --> Rascunho
    Rascunho --> Enviado: prestador envia
    Enviado --> Visualizado: cliente abre o link pela primeira vez
    Enviado --> Aprovado: cliente aprova
    Visualizado --> Aprovado: cliente aprova
    Enviado --> Ajuste: cliente pede ajuste
    Visualizado --> Ajuste: cliente pede ajuste
    Ajuste --> Enviado: prestador edita e reenvia
    Enviado --> Expirado: passou da validade
    Visualizado --> Expirado: passou da validade
    Expirado --> Enviado: prestador edita e reenvia
    Aprovado --> Pago: prestador marca como pago
    Pago --> [*]
```

"Expirado" não é gravado no banco: é calculado na leitura a partir da data de validade, então nenhum processo agendado precisa rodar à meia-noite. Editar um orçamento já enviado o reenvia com uma nova validade. Aprovado e pago não podem mais ser editados.

## Arquitetura

```mermaid
flowchart LR
    subgraph browser["Navegador"]
        panel["Painel do prestador"]
        public["Página pública /o/:token"]
    end

    subgraph next["Next.js 16 (App Router)"]
        proxy["proxy.ts<br/>checagem otimista da sessão"]
        rsc["Server Components<br/>leitura"]
        actions["Server Actions<br/>escrita"]
        routes["Route Handlers<br/>PDF e Better Auth"]
    end

    subgraph domain["src/domain (TypeScript puro, sem I/O)"]
        money["money e quote-calc<br/>centavos inteiros"]
        status["quote-status<br/>máquina de estados"]
        pix["pix<br/>BR Code + CRC16"]
    end

    repos["Repositórios Drizzle<br/>sempre filtrados pelo dono"]
    db[("libSQL<br/>SQLite local · Turso no deploy")]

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

- **Regras de negócio em `src/domain/`:** dinheiro, cálculo do orçamento, documentos (CPF/CNPJ), chave Pix, telefone, datas no fuso de São Paulo, máquina de estados e o BR Code do Pix. São funções puras, testadas sem banco e sem navegador.
- **Repositórios em `src/server/repositories/`:** recebem o banco como primeiro parâmetro e o id do dono em toda consulta. O id de um orçamento, cliente ou serviço de outro prestador é tratado como inexistente, nas páginas e nas Server Actions. Os testes de integração usam um arquivo SQLite temporário com as migrações reais.
- **Server Actions finas:** validam com zod (os mesmos schemas do formulário), chamam o repositório e revalidam a página. Erros de regra viram mensagens em português.
- **Limite de senhas erradas:** em 15 minutos, 5 por e-mail a partir do mesmo endereço, e 50 por e-mail somando todos os endereços. Vale para o formulário e para a rota `/api/auth`, com a mesma contagem: ela roda nos hooks do Better Auth, porque o limite embutido só cobre as rotas HTTP e conta na memória de cada instância. Cada login ocupa uma vaga enquanto a senha é conferida, para que tentativas simultâneas não passem todas juntas. Só a senha errada segura a vaga, por 15 minutos; logins certos ao mesmo tempo esperam a vez. A contagem fica no banco, então vale para várias instâncias, e guarda só um resumo (HMAC) do e-mail e do endereço. Quem erra a senha de outra pessoa de propósito tranca o próprio endereço, não a conta dela. Para fechar o login de uma conta para todos é preciso atacar de dez endereços ou mais, e ele reabre em no máximo 15 minutos; quem já entrou continua usando o painel. A resposta é a mesma quando o e-mail não tem conta.
- **O endereço, nesse limite:** vem do `X-Forwarded-For`. Uma faixa IPv6 inteira (/48) conta como um endereço só; quem tem IPv4 e IPv6 conta como dois. A Vercel sobrescreve esse cabeçalho, então inventar um valor não adianta. O `next start` aceita o que o visitante mandar: sem um proxy na frente que o sobrescreva, um valor novo a cada pedido escapa do limite de 5, e uma pessoa sozinha consegue fechar o login de uma conta. O que ainda segura nesse caso são os 50 por e-mail, cerca de 4.800 tentativas por dia.
- **Página pública:** `/o/[token]` não exige login. O token tem 32 caracteres base64url (192 bits aleatórios). Rascunhos e tokens inexistentes dão "Orçamento não encontrado". A página e o PDF levam `noindex`.
- **Autenticação:** Better Auth com e-mail e senha; a sessão fica no banco e o navegador guarda só o cookie. O `proxy.ts` só evita renderizar o painel sem cookie; a sessão é verificada de novo perto dos dados (`requireUser()` em páginas, actions e rotas).

## Pix do sinal

O QR Code e o copia-e-cola seguem o **BR Code estático** do *Manual de Padrões para Iniciação do Pix*, versão 2.11.0, do Banco Central ([PDF oficial](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf)), padrão EMV QRCPS-MPM. A montagem fica em [`src/domain/pix/br-code.ts`](src/domain/pix/br-code.ts) e o CRC em [`src/domain/pix/crc16.ts`](src/domain/pix/crc16.ts), sem biblioteca de Pix:

| ID | Campo | Valor |
| --- | --- | --- |
| 00 | Payload Format Indicator | `01` |
| 26 | Merchant Account Information | GUI `br.gov.bcb.pix` + chave Pix do prestador (+ descrição opcional) |
| 52 | Merchant Category Code | `0000` |
| 53 | Moeda | `986` (real) |
| 54 | Valor | valor do sinal, com ponto e duas casas (`45.90`) |
| 58 | País | `BR` |
| 59 | Nome do recebedor | nome do negócio em ASCII, até 25 caracteres |
| 60 | Cidade | cidade em ASCII, até 15 caracteres |
| 62 | Dados adicionais | `05` = txid derivado do número do orçamento (`ORC000042`) |
| 63 | CRC16 | CRC16-CCITT (polinômio `0x1021`, valor inicial `0xFFFF`) sobre todo o payload, incluindo `6304` |

Os testes conferem o payload e o CRC contra o exemplo do próprio manual (`…6304` + `1D3D`), além de nomes e cidades com acento ou longos demais (`José da Silva Instalações Elétricas Ltda`, `São José dos Campos`). O app só gera o Pix depois da aprovação e quando o sinal é maior que zero.

Como o BR Code é estático, ninguém avisa o app quando o pagamento cai: o prestador confere no banco e clica em "Marcar como pago". A confirmação automática exige Pix dinâmico por um PSP, que ficou fora do escopo.

## Decisões e trade-offs

- **Dinheiro em centavos inteiros.** Preços, totais e sinal são inteiros em centavos; quantidades em milésimos; descontos percentuais em pontos-base. Multiplicações usam `BigInt` com arredondamento meio para cima. Ponto flutuante aparece só na hora de formatar. A entrada aceita o jeito brasileiro (`1.234,56`, `1234,5`, `R$ 10`) e recusa lixo com mensagem, nunca vira `NaN`.
- **Next.js full-stack com Server Actions** em vez de uma API separada: um projeto só, tipos compartilhados de ponta a ponta e formulários que funcionam com pouco JavaScript no cliente. O preço é ficar mais preso ao modelo do Next.js. O projeto usa Cache Components: tudo o que depende da requisição fica dentro de `<Suspense>`, e o resto da página sai pré-renderizado.
- **libSQL com Drizzle:** o mesmo driver lê um arquivo SQLite no dev e nos testes e o Turso em produção, sem Docker e sem serviço de banco local. O custo é não ter recursos de um Postgres (por exemplo, `JSONB` e extensões), que o projeto não precisa. No arquivo local, o app usa uma conexão só, com uma operação por vez: depois de um `SQLITE_BUSY`, a versão atual do driver (0.5) desfaz em silêncio o que a mesma conexão grava.
- **Better Auth** em vez de Auth.js: e-mail e senha prontos, adaptador do Drizzle e sessão em banco, sem escrever hash de senha nem tabela de sessão à mão.
- **PDF com `@react-pdf/renderer`** em vez de Chrome headless: gera no servidor, cabe numa função da Vercel e reaproveita o mesmo modelo de dados (`QuoteView`) da página. O layout é escrito em componentes próprios do react-pdf, não em HTML.
- **"Visualizado" registrado pelo navegador**, num efeito do cliente, e não na renderização do servidor: o WhatsApp abre o link para montar a prévia e marcaria o orçamento como visto. O prestador logado também não conta.
- **"Expirado" calculado na leitura** em vez de gravado por um job: menos peças, e o painel sempre mostra o status certo.
- **Logo guardado no banco como data URL** (até 300 KB, só PNG ou JPEG conferidos pelos bytes iniciais): dispensa um serviço de arquivos. Para muitos usuários, o caminho é um storage de objetos (veja próximos passos).
- **Aprovação sem login do cliente:** quem tem o link aprova informando o nome. É o mesmo nível de confiança de um "pode fazer" no WhatsApp, agora com data, hora e nome registrados. Aprovar duas vezes, ou depois de expirar, não sobrescreve quem aprovou.
- **404 dentro do streaming:** como a página pública é transmitida aos poucos, um token inválido mostra "Orçamento não encontrado" com `noindex`, mas a resposta HTTP já saiu com status 200. O conteúdo de rascunhos nunca é enviado.

## Testes

- **Domínio:** valores e arredondamento, desconto e sinal, CPF/CNPJ (inclusive alfanumérico), tipos de chave Pix, telefone e link do WhatsApp, datas no fuso de São Paulo, transições de status, CRC16 e BR Code.
- **Integração:** repositórios contra um SQLite temporário com as migrações reais, incluindo o isolamento entre prestadores e a aprovação repetida, que não troca quem aprovou.
- **Componentes:** formulário de orçamento, botões de copiar, formulários de aprovação e ajuste, painel Pix e os estados da página pública.
- **End-to-end (Playwright):** entra como demo → cria um orçamento → envia → baixa o PDF → abre o link num celular emulado (Pixel 7) → o painel mostra "Visualizado" → aprova → confere o copia-e-cola do sinal → marca como pago. Outros testes cobrem o pedido de ajuste, valores que mudam com a página do cliente aberta, conta nova com logo, sessão expirada, senha errada vezes demais, outra conta na mesma aba, orçamento não salvo que espera a ida a outras telas, queda de conexão ao salvar, envio antes de o JavaScript carregar, telas de 320 px, textos enormes, uso só com o teclado e acessibilidade (axe).

Em todo push e pull request, o CI no GitHub Actions roda lint, typecheck e testes, e os testes end-to-end no Chromium, no Firefox e num iPhone emulado (WebKit, o motor do Safari).

## Deploy na Vercel + Turso

O projeto foi pensado para os planos gratuitos da Vercel e do Turso. As contas são suas: este repositório não faz deploy sozinho.

1. **Banco no Turso.** Crie uma conta em <https://turso.tech>, instale a [CLI do Turso](https://docs.turso.tech/cli/introduction) e rode:

   ```bash
   turso db create orcamento-rapido
   turso db show orcamento-rapido --url      # libsql://orcamento-rapido-<usuario>.turso.io
   turso db tokens create orcamento-rapido   # token de acesso
   ```

2. **Migrações.** Na sua máquina, aponte para o Turso e aplique as migrações (no PowerShell, troque `export` por `$env:NOME="valor"`):

   ```bash
   export DATABASE_URL="libsql://orcamento-rapido-<usuario>.turso.io"
   export DATABASE_AUTH_TOKEN="<token>"
   npm run db:migrate
   npm run db:seed   # opcional: cria a conta de demonstração com os dados de exemplo
   ```

   Sem o seed, o botão "Entrar com a conta de demonstração" não encontra a conta.

3. **Projeto na Vercel.** Em <https://vercel.com/new>, importe o repositório do GitHub (o framework Next.js é detectado) e cadastre as variáveis de ambiente:

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | a URL `libsql://…` do passo 1 |
   | `DATABASE_AUTH_TOKEN` | o token do passo 1 |
   | `BETTER_AUTH_SECRET` | um segredo aleatório: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
   | `APP_URL` | o endereço do app, por exemplo `https://orcamento-rapido.vercel.app` |

4. **Deploy.** Clique em *Deploy*. Se o endereço final for outro (domínio próprio, por exemplo), atualize `APP_URL` e faça um novo deploy: ele é usado nos links enviados aos clientes e na configuração da autenticação.

## Próximos passos

- Pix dinâmico por um PSP, com confirmação automática do pagamento por webhook.
- Envio do orçamento e dos avisos (visualizado, aprovado, ajuste) por e-mail.
- Logo em storage de objetos (Vercel Blob ou S3) em vez de data URL no banco.
- Histórico de versões do orçamento, para o cliente ver o que mudou depois de um ajuste.
- Empresas com vários usuários e permissões.
- Emissão de NFS-e a partir do orçamento pago.
- Duplicar orçamento e modelos de condições.

## Licença

[MIT](LICENSE)
