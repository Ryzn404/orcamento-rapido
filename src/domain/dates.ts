/**
 * Calendar helpers in the providers' time zone. The UTC offset comes from the
 * tz database through Intl, so nothing assumes UTC−3 (Brazil may bring back
 * daylight saving time).
 */
export const TIME_ZONE = "America/Sao_Paulo";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

const monthFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, month: "long" });

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZoneName: "longOffset",
});

/** dd/mm/aaaa in São Paulo time. */
export function formatDateBR(date: Date): string {
  return dateFormat.format(date);
}

/** "19/12/2026 às 12:05" in São Paulo time. */
export function formatDateTimeBR(date: Date): string {
  return `${dateFormat.format(date)} às ${timeFormat.format(date)}`;
}

/** "1 dia", "15 dias" */
export function formatDays(days: number): string {
  return `${days} ${days === 1 ? "dia" : "dias"}`;
}

export function monthNameBR(date: Date): string {
  return monthFormat.format(date);
}

function zonedParts(date: Date): { year: number; month: number; day: number; offsetMinutes: number } {
  const parts = Object.fromEntries(partsFormat.formatToParts(date).map((p) => [p.type, p.value]));
  const match = /GMT(?:([+-])(\d{2}):(\d{2}))?/.exec(parts.timeZoneName ?? "");
  const offsetMinutes = match?.[1] ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), offsetMinutes };
}

/** UTC instant of 00:00 in São Paulo on the given local date (day/month may overflow). */
function zonedMidnight(year: number, month: number, day: number): Date {
  const utcMidnight = Date.UTC(year, month - 1, day);
  let instant = utcMidnight - zonedParts(new Date(utcMidnight)).offsetMinutes * 60_000;
  const offsetThere = zonedParts(new Date(instant)).offsetMinutes;
  instant = utcMidnight - offsetThere * 60_000;
  return new Date(instant);
}

/** Last millisecond of the São Paulo day of `date`, `addDays` days later. */
export function endOfDayInZone(date: Date, addDays = 0): Date {
  const { year, month, day } = zonedParts(date);
  return new Date(zonedMidnight(year, month, day + addDays + 1).getTime() - 1);
}

/** São Paulo calendar month containing `now`; `end` is exclusive. */
export function monthRange(now: Date): { start: Date; end: Date } {
  const { year, month } = zonedParts(now);
  return { start: zonedMidnight(year, month, 1), end: zonedMidnight(year, month + 1, 1) };
}
