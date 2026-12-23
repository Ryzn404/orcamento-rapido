import { Button } from "@/components/ui/button";

/** What takes the place of a page that failed to load. */
export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div role="alert">
        <h1 className="text-xl font-semibold text-slate-900">Algo deu errado</h1>
        <p className="mt-2 text-slate-600">
          Não foi possível carregar esta página. Verifique sua conexão e tente de novo em instantes.
        </p>
      </div>
      <Button onClick={() => retry()}>Tentar de novo</Button>
    </div>
  );
}
