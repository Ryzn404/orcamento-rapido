import { Brand } from "@/components/brand";
import { ButtonLink } from "@/components/ui/button";
import { showDemoLogin } from "@/lib/demo";

const steps = [
  {
    title: "Monte em minutos",
    text: "Itens do seu catálogo ou avulsos, desconto em % ou R$, validade e percentual de sinal.",
  },
  {
    title: "Envie pelo WhatsApp",
    text: "Um link seguro com a sua marca e o PDF do orçamento, prontos para mandar ao cliente.",
  },
  {
    title: "Receba o sinal por Pix",
    text: "O cliente aprova pelo celular e já recebe o QR Code e o copia-e-cola com o valor do sinal.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-y-2 px-4 py-5">
        <div className="flex-1 basis-30">
          <Brand />
        </div>
        <nav aria-label="Conta" className="flex gap-2 whitespace-nowrap">
          <ButtonLink href="/entrar" variant="ghost">
            Entrar
          </ButtonLink>
          <ButtonLink href="/cadastro">Criar conta</ButtonLink>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-10 sm:pt-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">Para prestadores de serviço</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Orçamento enviado, aprovado e com sinal no Pix — tudo pelo celular do cliente.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">
          Para eletricistas, designers, freelancers e quem mais vive de orçamento. Sem planilha, sem PDF feito à mão,
          sem “vou ver e te aviso”.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/cadastro" className="px-5 py-3 text-base">
            Começar grátis
          </ButtonLink>
          {showDemoLogin() ? (
            <ButtonLink href="/entrar" variant="secondary" className="px-5 py-3 text-base">
              Ver a conta de demonstração
            </ButtonLink>
          ) : null}
        </div>

        <ol className="mt-16 grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-700">
                {index + 1}
              </span>
              <h2 className="mt-3 font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{step.text}</p>
            </li>
          ))}
        </ol>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        Projeto de portfólio · dados de exemplo fictícios · código aberto (MIT)
      </footer>
    </div>
  );
}
