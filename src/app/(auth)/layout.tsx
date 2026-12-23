import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { getCurrentUser } from "@/server/session";

/** Not in the proxy, which only sees the cookie: an expired one would go back and forth with the panel. */
async function SkipIfSignedIn() {
  if (await getCurrentUser()) redirect("/painel");
  return null;
}

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <Suspense fallback={null}>
        <SkipIfSignedIn />
      </Suspense>
      <header className="mb-8">
        <Brand />
      </header>
      <main className="w-full max-w-sm">{children}</main>
    </div>
  );
}
