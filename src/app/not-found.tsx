import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Página não encontrada</h1>
      <p className="text-slate-600">O endereço que você abriu não existe ou foi movido.</p>
      <ButtonLink href="/">Voltar ao início</ButtonLink>
    </main>
  );
}
