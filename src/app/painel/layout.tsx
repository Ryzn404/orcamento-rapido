import { Suspense } from "react";
import { BrandMark } from "@/components/brand";
import { NavAnchor } from "@/components/nav-anchor";
import { NavLink } from "@/components/nav-link";
import { OneAccountPerTab } from "@/components/one-account-per-tab";
import { getCurrentUser } from "@/server/session";

const NAV_ITEMS = [
  { href: "/painel", label: "Orçamentos", exact: true },
  { href: "/painel/catalogo", label: "Catálogo", exact: false },
  { href: "/painel/clientes", label: "Clientes", exact: false },
  { href: "/painel/perfil", label: "Perfil", exact: false },
];

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3">
      <OneAccountPerTab id={user.id} />
      <span title={user.name} className="hidden max-w-32 truncate text-sm text-slate-600 sm:block md:max-w-56">
        {user.name}
      </span>
      <form action="/sair" method="post">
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
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:h-16 sm:flex-nowrap sm:py-0">
          <a href="/painel" className="shrink-0 rounded-lg" aria-label="Orçamento Rápido — início">
            <BrandMark />
          </a>
          <nav
            aria-label="Principal"
            className="order-last -mx-1 flex w-full flex-wrap gap-1 px-1 pb-1 sm:order-none sm:w-auto sm:flex-1 sm:pb-0"
          >
            {/* usePathname() is runtime data on dynamic routes (/painel/orcamentos/[id]);
                the fallback keeps the same links, so the header does not jump */}
            <Suspense
              fallback={NAV_ITEMS.map((item) => (
                <NavAnchor key={item.href} href={item.href} active={false}>
                  {item.label}
                </NavAnchor>
              ))}
            >
              {NAV_ITEMS.map((item) => (
                <NavLink key={item.href} href={item.href} exact={item.exact}>
                  {item.label}
                </NavLink>
              ))}
            </Suspense>
          </nav>
          <div className="ml-auto sm:ml-0">
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
