import { Suspense } from "react";
import { PageHeader, PageSkeleton } from "@/components/ui/card";
import { requireUser } from "@/server/session";

async function Dashboard() {
  const user = await requireUser();
  return <PageHeader title={`Olá, ${user.name}`} description="Seus orçamentos aparecem aqui." />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
