export const TIME_ZONE = "America/Sao_Paulo";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** dd/mm/aaaa in São Paulo time. */
export function formatDateBR(date: Date): string {
  return dateFormat.format(date);
}
