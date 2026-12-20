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
