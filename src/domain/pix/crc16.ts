/**
 * CRC16-CCITT as required by the BR Code (field 63): polynomial 0x1021,
 * initial value 0xFFFF, no reflection, no final XOR (a.k.a. CRC-16/CCITT-FALSE).
 * It is computed over the UTF-8 bytes of the whole payload, including "6304".
 */
export function crc16Ccitt(data: string): number {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(data)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** CRC as 4 uppercase hexadecimal digits, the format of field 63. */
export function crc16Hex(data: string): string {
  return crc16Ccitt(data).toString(16).toUpperCase().padStart(4, "0");
}
