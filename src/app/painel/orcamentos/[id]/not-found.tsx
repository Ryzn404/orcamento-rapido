import { ButtonLink } from "@/components/ui/button";

/** Inside the panel, so that the menu stays. */
export default function QuoteNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Orçamento não encontrado</h1>
      <p className="text-slate-600">Ele pode ter sido excluído, ou o endereço está incompleto.</p>
      <ButtonLink href="/painel">Ver orçamentos</ButtonLink>
    </div>
  );
}
