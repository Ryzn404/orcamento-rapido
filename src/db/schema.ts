import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { DocumentType } from "@/domain/documents";
import type { PixKeyType } from "@/domain/pix-key";
import type { StoredQuoteStatus } from "@/domain/quote-status";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });
const createdAt = () =>
  timestamp("created_at")
    .notNull()
    .$defaultFn(() => new Date());
const updatedAt = () =>
  timestamp("updated_at")
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Better Auth tables (field names follow the Better Auth core schema)
// ---------------------------------------------------------------------------

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// Domain tables. Money in integer cents, quantities in thousandths.
// ---------------------------------------------------------------------------

/**
 * Logins that take one of the places of the limit, each of them until `until`: the ones being checked
 * now and the wrong passwords. The hashes are HMACs: no e-mail or address is kept here.
 */
export const loginAttempts = sqliteTable(
  "login_attempt",
  {
    id: text("id").primaryKey(),
    emailHash: text("email_hash").notNull(),
    addressHash: text("address_hash").notNull(),
    wrong: integer("wrong", { mode: "boolean" }).notNull(),
    until: timestamp("until").notNull(),
  },
  (t) => [index("login_attempt_email_idx").on(t.emailHash)],
);

export const providerProfiles = sqliteTable("provider_profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  businessName: text("business_name").notNull(),
  document: text("document").notNull(),
  documentType: text("document_type").$type<DocumentType>().notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  pixKeyType: text("pix_key_type").$type<PixKeyType>().notNull(),
  pixKey: text("pix_key").notNull(),
  /** data:image/png;base64,... (small images only, see README) */
  logoDataUrl: text("logo_data_url"),
  nextQuoteNumber: integer("next_quote_number").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const services = sqliteTable(
  "service",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    unit: text("unit").notNull(),
    defaultPriceCents: integer("default_price_cents").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("service_user_id_idx").on(t.userId)],
);

export const clients = sqliteTable(
  "client",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    whatsapp: text("whatsapp"),
    email: text("email"),
    createdAt: createdAt(),
  },
  (t) => [index("client_user_id_idx").on(t.userId)],
);

export const quotes = sqliteTable(
  "quote",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    publicToken: text("public_token").notNull().unique(),
    status: text("status").$type<StoredQuoteStatus>().notNull().default("draft"),
    discountType: text("discount_type").$type<"percent" | "amount">(),
    /** basis points when percent, cents when amount */
    discountValue: integer("discount_value").notNull().default(0),
    validityDays: integer("validity_days").notNull(),
    depositPercent: integer("deposit_percent").notNull(),
    terms: text("terms").notNull().default(""),
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    depositCents: integer("deposit_cents").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    sentAt: timestamp("sent_at"),
    expiresAt: timestamp("expires_at"),
    viewedAt: timestamp("viewed_at"),
    approvedAt: timestamp("approved_at"),
    approvedByName: text("approved_by_name"),
    changesRequestedAt: timestamp("changes_requested_at"),
    changesRequestMessage: text("changes_request_message"),
    paidAt: timestamp("paid_at"),
  },
  (t) => [
    uniqueIndex("quote_user_number_idx").on(t.userId, t.number),
    index("quote_user_status_idx").on(t.userId, t.status),
    index("quote_user_approved_idx").on(t.userId, t.approvedAt).where(sql`${t.approvedAt} is not null`),
  ],
);

export const quoteItems = sqliteTable(
  "quote_item",
  {
    id: text("id").primaryKey(),
    quoteId: text("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    serviceId: text("service_id").references(() => services.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    unit: text("unit").notNull(),
    quantityMilli: integer("quantity_milli").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
  },
  (t) => [index("quote_item_quote_id_idx").on(t.quoteId)],
);

export const quotesRelations = relations(quotes, ({ one, many }) => ({
  client: one(clients, { fields: [quotes.clientId], references: [clients.id] }),
  profile: one(providerProfiles, { fields: [quotes.userId], references: [providerProfiles.userId] }),
  items: many(quoteItems),
}));

export const quoteItemsRelations = relations(quoteItems, ({ one }) => ({
  quote: one(quotes, { fields: [quoteItems.quoteId], references: [quotes.id] }),
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  quotes: many(quotes),
}));

export type ProviderProfile = typeof providerProfiles.$inferSelect;
export type Service = typeof services.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Quote = typeof quotes.$inferSelect;
export type QuoteItem = typeof quoteItems.$inferSelect;
