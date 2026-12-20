import { CopyButton } from "@/components/copy-button";
import { Card } from "@/components/ui/card";
import { formatBRL } from "@/domain/money";

export function PixPanel({
  payload,
  amountCents,
  qrSrc,
  businessName,
}: {
  payload: string;
  amountCents: number;
  qrSrc: string;
  businessName: string;
}) {
  const amount = formatBRL(amountCents);
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Pague o sinal com Pix</h2>
        <p className="mt-1 text-2xl font-bold text-emerald-800">{amount}</p>
      </div>
      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- data: URL generated on the server */}
        <img
          src={qrSrc}
          alt={`QR Code Pix para pagar o sinal de ${amount} a ${businessName}`}
          width={224}
          height={224}
          className="size-56 rounded-lg bg-white p-2 ring-1 ring-slate-200"
        />
      </div>
      <div>
        <p className="text-sm font-medium text-slate-700">Pix copia e cola</p>
        <p className="mt-1 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 ring-1 ring-inset ring-slate-200">
          {payload}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton text={payload} label="Copiar código Pix" copiedLabel="Código Pix copiado" variant="primary" />
      </div>
      <p className="text-sm text-slate-600">Abra o app do seu banco e escolha Pix › Ler QR Code ou Pix copia e cola.</p>
      <p className="text-sm text-slate-600">O prestador confirma o recebimento manualmente.</p>
    </Card>
  );
}
