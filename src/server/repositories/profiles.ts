import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { providerProfiles, type ProviderProfile } from "@/db/schema";
import type { ProfileInput } from "@/domain/schemas";

export async function getProfile(db: Db, userId: string): Promise<ProviderProfile | null> {
  const profile = await db.query.providerProfiles.findFirst({ where: eq(providerProfiles.userId, userId) });
  return profile ?? null;
}

/** `logoDataUrl`: a data URL to replace the logo, null to remove it, undefined to keep it. */
export type ProfileData = ProfileInput & { logoDataUrl?: string | null };

export async function upsertProfile(db: Db, userId: string, data: ProfileData): Promise<void> {
  const fields = {
    businessName: data.businessName,
    document: data.document,
    documentType: data.documentType,
    phone: data.phone,
    city: data.city,
    pixKeyType: data.pixKeyType,
    pixKey: data.pixKey,
    ...(data.logoDataUrl !== undefined ? { logoDataUrl: data.logoDataUrl } : {}),
  };
  await db
    .insert(providerProfiles)
    .values({ userId, ...fields })
    .onConflictDoUpdate({ target: providerProfiles.userId, set: { ...fields, updatedAt: new Date() } });
}
