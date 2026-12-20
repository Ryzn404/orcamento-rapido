"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { NavAnchor } from "@/components/nav-anchor";

export function NavLink({ href, exact = false, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <NavAnchor href={href} active={active}>
      {children}
    </NavAnchor>
  );
}
