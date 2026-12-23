import { Document, Image, Link, Page, StyleSheet, Text, View, type TextProps } from "@react-pdf/renderer";
import { formatDateBR, formatDays } from "@/domain/dates";
import { formatBRL } from "@/domain/money";
import type { QuoteView } from "@/server/quote-view";
import { breakLongWord, toPdfText } from "./pdf-text";

// Built-in Helvetica covers the Latin-1 characters of Portuguese (WinAnsi). It has no
// U+2212 minus sign, so the discount line uses a plain hyphen. What users type goes through
// <UserText>, which replaces the characters that the font does not have.
const colors = { ink: "#0f172a", muted: "#475569", line: "#e2e8f0", soft: "#f8fafc", brand: "#047857" };

const styles = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 10, color: colors.ink },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  provider: { flexDirection: "row", alignItems: "center", maxWidth: "62%" },
  logo: { width: 48, height: 48, marginRight: 12, objectFit: "contain" },
  monogram: {
    width: 48,
    height: 48,
    marginRight: 12,
    borderRadius: 8,
    backgroundColor: colors.brand,
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 18,
    textAlign: "center",
    paddingTop: 14,
  },
  businessName: { fontFamily: "Helvetica-Bold", fontSize: 15 },
  small: { fontSize: 9, color: colors.muted, marginTop: 2 },
  quoteBox: { alignItems: "flex-end" },
  quoteLabel: { fontSize: 9, color: colors.muted, letterSpacing: 1 },
  quoteNumber: { fontFamily: "Helvetica-Bold", fontSize: 18, marginTop: 2 },
  section: { marginTop: 24 },
  sectionTitle: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 6 },
  clientName: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: colors.soft,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: colors.muted,
  },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 7, paddingHorizontal: 8 },
  colDescription: { flex: 1, paddingRight: 8 },
  colQuantity: { width: 80, textAlign: "right" },
  colUnit: { width: 80, textAlign: "right" },
  colTotal: { width: 100, textAlign: "right" },
  totals: { marginTop: 12, marginLeft: "auto", width: 230 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.ink,
    marginTop: 4,
    paddingTop: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
  },
  status: { marginTop: 20, padding: 10, borderRadius: 6, backgroundColor: "#ecfdf5", color: "#065f46" },
  terms: { fontSize: 10, lineHeight: 1.4 }, // without fontSize, react-pdf spaces the lines for 18 pt
  link: { color: colors.brand, textDecoration: "none" },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: colors.muted,
  },
});

function UserText({ children, longestWord, ...props }: Omit<TextProps, "children"> & { children: string; longestWord?: number }) {
  return (
    <Text {...props} hyphenationCallback={(word) => breakLongWord(word, longestWord)}>
      {toPdfText(children) || "-"}
    </Text>
  );
}

function validityText(view: QuoteView): string {
  if (view.expiresAt) return `Válido até ${formatDateBR(view.expiresAt)}`;
  return `Validade de ${formatDays(view.validityDays)} a partir do envio`;
}

function statusText(view: QuoteView): string | null {
  if (view.status === "paid" && view.paidAt) return `Pago em ${formatDateBR(view.paidAt)}.`;
  if (view.status === "approved" && view.approvedAt) {
    return `Aprovado por ${view.approvedByName ?? "cliente"} em ${formatDateBR(view.approvedAt)}.`;
  }
  return null;
}

function onlineTitle(view: QuoteView): string {
  return view.status === "sent" || view.status === "viewed" ? "Veja e aprove online" : "Veja o orçamento online";
}

function pixNote(view: QuoteView): string | null {
  if (view.depositCents === 0) return null;
  if (view.status === "approved") return "A página mostra o Pix do sinal.";
  if (view.status === "sent" || view.status === "viewed") return "Depois de aprovar, a página mostra o Pix do sinal.";
  return null;
}

/** A4 quote: provider, client, items, totals, deposit, terms, validity and the public link. */
export function QuoteDocument({ view }: { view: QuoteView }) {
  const issuedAt = view.sentAt ?? view.createdAt;
  const status = statusText(view);
  return (
    <Document
      title={`Orçamento ${view.numberLabel} - ${view.provider.businessName}`}
      author={view.provider.businessName}
      creator="Orçamento Rápido"
      producer="Orçamento Rápido"
      language="pt-BR"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.provider}>
            {view.provider.logoDataUrl ? (
              // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt attribute
              <Image src={view.provider.logoDataUrl} style={styles.logo} />
            ) : (
              <Text style={styles.monogram}>{view.provider.initials}</Text>
            )}
            <View>
              <UserText style={styles.businessName}>{view.provider.businessName}</UserText>
              <Text style={styles.small}>{view.provider.documentLabel}</Text>
              <UserText style={styles.small}>{`${view.provider.city} · ${view.provider.phoneLabel}`}</UserText>
            </View>
          </View>
          <View style={styles.quoteBox}>
            <Text style={styles.quoteLabel}>ORÇAMENTO</Text>
            <Text style={styles.quoteNumber}>Nº {view.numberLabel}</Text>
            <Text style={styles.small}>Emitido em {formatDateBR(issuedAt)}</Text>
            <Text style={styles.small}>{validityText(view)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cliente</Text>
          <UserText style={styles.clientName}>{view.client.name}</UserText>
          {view.client.whatsappLabel ? <Text style={styles.small}>{view.client.whatsappLabel}</Text> : null}
          {view.client.email ? <UserText style={styles.small}>{view.client.email}</UserText> : null}
        </View>

        <View style={styles.section}>
          <View style={styles.tableHeader} fixed>
            <Text style={styles.colDescription}>Descrição</Text>
            <Text style={styles.colQuantity}>Qtd.</Text>
            <Text style={styles.colUnit}>Unitário</Text>
            <Text style={styles.colTotal}>Total</Text>
          </View>
          {view.items.map((item) => (
            <View key={item.id} style={styles.row} wrap={false}>
              <UserText style={styles.colDescription}>{item.description}</UserText>
              <UserText style={styles.colQuantity} longestWord={12}>{`${item.quantityLabel} ${item.unit}`}</UserText>
              <Text style={styles.colUnit}>{formatBRL(item.unitPriceCents)}</Text>
              <Text style={styles.colTotal}>{formatBRL(item.totalCents)}</Text>
            </View>
          ))}
        </View>

        {/* Outside the table: its fixed header would repeat on a page that only has the totals. */}
        <View style={styles.totals} wrap={false}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{formatBRL(view.subtotalCents)}</Text>
          </View>
          {view.discountLabel ? (
            <View style={styles.totalRow}>
              <Text>{view.discountLabel}</Text>
              <Text>- {formatBRL(view.discountCents)}</Text>
            </View>
          ) : null}
          <View style={styles.grandTotal}>
            <Text>Total</Text>
            <Text>{formatBRL(view.totalCents)}</Text>
          </View>
          {view.depositCents > 0 ? (
            <View style={styles.totalRow}>
              <Text>Sinal ({view.depositPercent}%)</Text>
              <Text>{formatBRL(view.depositCents)}</Text>
            </View>
          ) : null}
        </View>

        {status ? <UserText style={styles.status}>{status}</UserText> : null}

        {view.terms ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={40}>
              Condições
            </Text>
            <UserText style={styles.terms}>{view.terms}</UserText>
          </View>
        ) : null}

        {view.status !== "draft" ? (
          <View style={styles.section} wrap={false}>
            <Text style={styles.sectionTitle}>{onlineTitle(view)}</Text>
            <Link src={view.publicUrl} style={styles.link}>
              {view.publicUrl}
            </Link>
            {pixNote(view) ? <Text style={styles.small}>{pixNote(view)}</Text> : null}
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <UserText>{`${view.provider.businessName} · Orçamento ${view.numberLabel}`}</UserText>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
