import type { Metadata } from "next";
import { Suspense } from "react";
import { DeleteForm } from "@/components/delete-form";
import { ServiceForm } from "@/components/service-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { formatBRL } from "@/domain/money";
import { removeService } from "@/server/actions/services";
import { listServices } from "@/server/repositories/services";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Catálogo" };

async function CatalogContent({ searchParams }: Pick<PageProps<"/painel/catalogo">, "searchParams">) {
  const user = await requireUser();
  const [services, params] = await Promise.all([listServices(getDb(), user.id), searchParams]);
  const editId = typeof params.editar === "string" ? params.editar : null;
  const editing = services.find((service) => service.id === editId);
  return (
    <>
      <PageHeader title="Catálogo" description="Serviços que você usa com frequência. Aparecem prontos ao montar um orçamento." />
      <div className="space-y-6">
        <ServiceForm key={editing?.id ?? "new"} service={editing} />
        {services.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-medium text-slate-900">Nenhum serviço cadastrado ainda.</p>
            <p className="mt-1 text-sm text-slate-600">Cadastre acima o primeiro serviço do seu catálogo.</p>
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-slate-200 md:grid md:grid-cols-[minmax(0,1fr)_8rem_9rem_auto_auto] md:gap-x-4">
              <li
                aria-hidden
                className="col-span-full hidden grid-cols-subgrid px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid"
              >
                <span>Serviço</span>
                <span>Unidade</span>
                <span className="text-right">Preço</span>
              </li>
              {services.map((service) => (
                <li
                  key={service.id}
                  className="col-span-full flex flex-col gap-3 px-5 py-4 md:grid md:grid-cols-subgrid md:items-center"
                >
                  <span className="wrap-anywhere font-medium text-slate-900">{service.name}</span>
                  <span className="wrap-anywhere text-sm text-slate-600">
                    <span className="md:hidden">Unidade: </span>
                    {service.unit}
                  </span>
                  <span className="text-sm font-medium text-slate-900 md:text-right">{formatBRL(service.defaultPriceCents)}</span>
                  <div className="flex flex-wrap items-center gap-2 md:contents">
                    <ButtonLink
                      href={`/painel/catalogo?editar=${service.id}`}
                      variant="secondary"
                      aria-label={`Editar ${service.name}`}
                    >
                      Editar
                    </ButtonLink>
                    <DeleteForm action={removeService} id={service.id} itemName={service.name} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

export default function CatalogPage({ searchParams }: PageProps<"/painel/catalogo">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CatalogContent searchParams={searchParams} />
    </Suspense>
  );
}
