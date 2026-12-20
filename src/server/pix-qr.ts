import QRCode from "qrcode";

/** QR Code of a Pix payload as an SVG string (generated on the server from our own payload). */
export async function pixQrSvg(payload: string): Promise<string> {
  return QRCode.toString(payload, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}

/** The QR Code as a data URL, for an <img> with alt text. */
export async function pixQrDataUrl(payload: string): Promise<string> {
  const svg = await pixQrSvg(payload);
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
