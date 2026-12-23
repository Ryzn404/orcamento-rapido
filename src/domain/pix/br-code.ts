import { crc16Hex } from "./crc16";

/**
 * Static Pix QR Code ("copia e cola") following the EMV QRCPS-MPM layout used
 * by the BR Code, as described in the BCB "Manual de Padrões para Iniciação do
 * Pix" (§2.5–2.6). Each field is ID (2 digits) + length (2 digits) + value.
 */

const PIX_GUI = "br.gov.bcb.pix";
const MAX_FIELD_LENGTH = 99;
const MERCHANT_NAME_MAX = 25;
const MERCHANT_CITY_MAX = 15;
/** Field 54 holds 13 characters: "9999999999.99". */
export const MAX_PIX_AMOUNT_CENTS = 999_999_999_999;
const TXID_PATTERN = /^[A-Za-z0-9]{1,25}$/;
const NO_TXID = "***";

export type StaticPixInput = {
  /** Pix key already normalized (see normalizePixKey). */
  key: string;
  merchantName: string;
  merchantCity: string;
  /** Omit to let the payer type the amount. */
  amountCents?: number;
  /** Up to 25 characters [A-Za-z0-9]; "***" is used when omitted. */
  txid?: string;
  /** Free text shown to the payer (infoAdicional), cut to fit the template. */
  description?: string;
};

function field(id: string, value: string): string {
  if (value.length > MAX_FIELD_LENGTH) {
    throw new RangeError(`BR Code field ${id} is longer than ${MAX_FIELD_LENGTH} characters`);
  }
  return id + String(value.length).padStart(2, "0") + value;
}

/** Removes accents, keeps printable ASCII, collapses spaces and cuts to `max` characters. */
export function toEmvText(raw: string, max: number): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

function formatAmount(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new RangeError("Pix amount must be a positive integer number of cents");
  }
  if (cents > MAX_PIX_AMOUNT_CENTS) throw new RangeError("Pix amount does not fit the 13 characters of field 54");
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function buildStaticPixPayload(input: StaticPixInput): string {
  const txid = input.txid ?? NO_TXID;
  if (input.txid !== undefined && !TXID_PATTERN.test(input.txid)) {
    throw new RangeError("txid must have 1 to 25 characters from [A-Za-z0-9]");
  }

  const merchantName = toEmvText(input.merchantName, MERCHANT_NAME_MAX);
  const merchantCity = toEmvText(input.merchantCity, MERCHANT_CITY_MAX);
  if (!merchantName || !merchantCity) {
    throw new RangeError("Merchant name and city are required");
  }

  let account = field("00", PIX_GUI) + field("01", input.key);
  if (input.description) {
    const room = MAX_FIELD_LENGTH - account.length - 4; // 4 = ID + length of field 02
    const info = room > 0 ? toEmvText(input.description, room) : "";
    if (info) account += field("02", info);
  }

  const payload =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (input.amountCents === undefined ? "" : field("54", formatAmount(input.amountCents))) +
    field("58", "BR") +
    field("59", merchantName) +
    field("60", merchantCity) +
    field("62", field("05", txid)) +
    "6304";

  return payload + crc16Hex(payload);
}

/** Reads one level of EMV fields (call it again on a template such as 26 or 62). */
export function parseEmv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let i = 0;
  while (i < payload.length) {
    const id = payload.slice(i, i + 2);
    const length = Number(payload.slice(i + 2, i + 4));
    const value = payload.slice(i + 4, i + 4 + length);
    if (id.length < 2 || !Number.isInteger(length) || value.length !== length) {
      throw new SyntaxError(`Invalid EMV field at position ${i}`);
    }
    fields.set(id, value);
    i += 4 + length;
  }
  return fields;
}

/** txid of a quote's deposit: "ORC" + quote number with 6 digits. */
export function pixTxid(quoteNumber: number): string {
  return `ORC${String(quoteNumber).padStart(6, "0")}`;
}
