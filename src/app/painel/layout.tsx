import { Suspense } from "react";
import { BrandMark } from "@/components/brand";
import { NavLink } from "@/components/nav-link";
import { getCurrentUser } from "@/server/session";
import { signOut } from "@/server/actions/auth";

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-sm text-slate-600 sm:inline">{user.name}</span>
      <form action={signOut}>
        <button type="submit" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
          Sair
        </button>
      </form>
    </div>
  );
}

export default function PanelLayout({ children }: LayoutProps<"/painel">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <a href="/painel" className="shrink-0 rounded-lg" aria-label="Orçamento Rápido — início">
            <BrandMark />
          </a>
          <nav aria-label="Principal" className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1">
            <NavLink href="/painel" exact>
              Orçamentos
            </NavLink>
            <NavLink href="/painel/catalogo">Catálogo</NavLink>
            <NavLink href="/painel/clientes">Clientes</NavLink>
            <NavLink href="/painel/perfil">Perfil</NavLink>
          </nav>
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
