import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile-form";
import { Alert } from "@/components/ui/alert";
import { PageHeader, PageSkeleton } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { formatDocument } from "@/domain/documents";
import { formatPhone } from "@/domain/phone";
import { getProfile } from "@/server/repositories/profiles";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Perfil" };

async function ProfileContent({ searchParams }: Pick<PageProps<"/painel/perfil">, "searchParams">) {
  const user = await requireUser();
  const [profile, params] = await Promise.all([getProfile(getDb(), user.id), searchParams]);
  const welcome = params["boas-vindas"] === "1";
  return (
    <>
      <PageHeader title="Perfil" description="Estes dados aparecem nos orçamentos e geram o Pix do sinal." />
      {welcome && !profile ? (
        <Alert tone="info" className="mb-4">
          Complete seu perfil para criar orçamentos.
        </Alert>
      ) : null}
      <div className="max-w-3xl">
        <ProfileForm
          initial={{
            businessName: profile?.businessName ?? "",
            document: profile ? formatDocument(profile.document) : "",
            phone: profile ? formatPhone(profile.phone) : "",
            city: profile?.city ?? "",
            pixKeyType: profile?.pixKeyType ?? "",
            pixKey: profile?.pixKey ?? "",
          }}
          logoDataUrl={profile?.logoDataUrl ?? null}
        />
      </div>
    </>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/painel/perfil">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
