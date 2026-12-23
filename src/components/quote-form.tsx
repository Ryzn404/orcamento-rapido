"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { centsToInput, formatBRL, parseBRL, parsePercent, parseQuantity } from "@/domain/money";
import { calcQuoteTotals, type Discount } from "@/domain/quote-calc";
import type { QuoteFormValues } from "@/domain/schemas";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { SubmitButton } from "@/components/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField, TextareaField, TextField } from "@/components/ui/fields";
import { StateForm } from "@/components/ui/state-form";

const MAX_ITEMS = 50;

export type QuoteFormClient = { id: string; name: string };
export type QuoteFormService = { id: string; name: string; unit: string; defaultPriceCents: number };

type ItemState = { key: number; serviceId: string | null; description: string; unit: string; quantity: string; unitPrice: string };

/** QuoteFormValues with the string-typed fields the inputs hold. */
export type QuoteFormInitial = {
  clientId: string;
  items: { serviceId?: string | null; description: string; unit: string; quantity: string; unitPrice: string }[];
  discountType: QuoteFormValues["discountType"];
  discountValue: string;
  validityDays: string;
  depositPercent: string;
  terms: string;
};

const DEFAULTS: QuoteFormInitial = {
  clientId: "",
  items: [],
  discountType: "none",
  discountValue: "",
  validityDays: "15",
  depositPercent: "30",
  terms: "",
};

function toDiscount(type: QuoteFormInitial["discountType"], value: string): Discount {
  if (type === "percent") {
    const basisPoints = parsePercent(value);
    return basisPoints ? { type: "percent", basisPoints } : null;
  }
  if (type === "amount") {
    const cents = parseBRL(value);
    return cents ? { type: "amount", cents } : null;
  }
  return null;
}

function toDepositPercent(value: string): number {
  const n = Number(value.trim());
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
}

/** On a closed select each arrow or letter picks an option, which would add a service: open the list instead. */
function openCatalog(event: KeyboardEvent<HTMLSelectElement>) {
  const picks = event.key.length === 1 ? event.key !== " " : /^(Arrow|Page|Home|End)/.test(event.key);
  if (!picks || event.altKey || event.ctrlKey || event.metaKey || !("showPicker" in event.currentTarget)) return;
  event.preventDefault();
  event.currentTarget.showPicker();
}

type Draft = { initial: QuoteFormInitial; version?: number };

/** What was typed in this tab and not saved yet. */
const drafts = new Map<string, Draft>();

type QuoteFormProps = {
  clients: QuoteFormClient[];
  services: QuoteFormService[];
  /** saveQuote already bound to the quote id (or null when creating) */
  action: FormAction;
  initial?: QuoteFormInitial;
  /** version of the quote being edited (see quoteVersion): a newer one is never overwritten silently */
  version?: number;
  cancelHref: string;
  /** extra warning shown above the form (e.g. "saving resends the quote") */
  notice?: string;
  /** whose draft this is, and of which quote: what is typed is kept under it until it is saved or cancelled */
  draftKey?: string;
};

/**
 * What was typed waits while the user goes to "Clientes" or "Catálogo": Next keeps the last pages
 * mounted, and draftKey covers the longer trips. Once something is typed, the form stays on the version
 * of the quote it started from (a newer one is reported when saving); before that it follows the
 * server. Saving or cancelling leaves nothing behind.
 */
export function QuoteForm({ initial = DEFAULTS, version, draftKey, ...props }: QuoteFormProps) {
  const [draftOf, setDraftOf] = useState<Draft | null>(() => (draftKey && drafts.get(draftKey)) || null);
  const [generation, setGeneration] = useState(0);
  const finished = useRef(false);
  const setFinished = useCallback((value: boolean) => {
    finished.current = value;
  }, []);

  useLayoutEffect(
    () => () => {
      if (!finished.current) return;
      finished.current = false;
      if (draftKey) drafts.delete(draftKey);
      setDraftOf(null);
      setGeneration((n) => n + 1);
    },
    [draftKey],
  );

  const source = draftOf ?? { initial, version };
  return (
    <QuoteFormFields
      key={`${generation}:${source.version}`}
      {...props}
      {...source}
      onEdit={() => setDraftOf(source)}
      keepDraft={draftKey && draftOf ? (typed) => drafts.set(draftKey, { initial: typed, version: source.version }) : undefined}
      setFinished={setFinished}
    />
  );
}

function QuoteFormFields({
  clients,
  services,
  action,
  initial,
  version,
  cancelHref,
  notice,
  onEdit,
  keepDraft,
  setFinished,
}: Omit<QuoteFormProps, "draftKey"> & {
  initial: QuoteFormInitial;
  onEdit: () => void;
  /** given what is typed at the moment, once something is */
  keepDraft?: (typed: QuoteFormInitial) => void;
  /** true while a save is running or after Cancelar: if the page is left now, the draft is over */
  setFinished: (finished: boolean) => void;
}) {
  const [state, formAction] = useFormAction(action);
  const errors = state.fieldErrors ?? {};
  // The server names items by position; these are the items as they were when the form was sent.
  const [sentKeys, setSentKeys] = useState<number[]>([]);
  const itemList = useRef<HTMLUListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const nextKey = useRef(initial.items.length);

  useEffect(() => {
    setFinished(false); // the action answered instead of leaving the page
  }, [state, setFinished]);

  const [chosenClient, setChosenClient] = useState(initial.clientId);
  const clientId = clients.some((client) => client.id === chosenClient) ? chosenClient : ""; // it may be gone by now
  const [items, setItems] = useState<ItemState[]>(() =>
    initial.items.map((item, key) => ({
      key,
      serviceId: item.serviceId ?? null,
      description: item.description,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  );
  const [discountType, setDiscountType] = useState(initial.discountType);
  const [discountValue, setDiscountValue] = useState(initial.discountValue);
  const [validityDays, setValidityDays] = useState(initial.validityDays);
  const [depositPercent, setDepositPercent] = useState(initial.depositPercent);
  const [terms, setTerms] = useState(initial.terms);

  function addItem(item: Partial<ItemState>) {
    if (items.length >= MAX_ITEMS) return;
    onEdit();
    const key = nextKey.current++;
    setItems((current) => [
      ...current,
      { key, serviceId: null, description: "", unit: "un", quantity: "1", unitPrice: "", ...item },
    ]);
  }

  function addFromCatalog(serviceId: string) {
    const service = services.find((s) => s.id === serviceId);
    if (!service) return;
    addItem({
      serviceId: service.id,
      description: service.name,
      unit: service.unit,
      unitPrice: centsToInput(service.defaultPriceCents),
    });
  }

  function removeItem(index: number) {
    onEdit();
    // The focused button goes away with the item: move on to the next one.
    const other = itemList.current?.children[index + 1] ?? itemList.current?.children[index - 1];
    (other?.querySelector("input") ?? addButton.current)?.focus();
    setItems((current) => current.filter((_, i) => i !== index));
  }

  function updateItem(key: number, patch: Partial<ItemState>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  const totals = calcQuoteTotals({
    items: items.map((item) => ({
      quantityMilli: parseQuantity(item.quantity) ?? 0,
      unitPriceCents: parseBRL(item.unitPrice) ?? 0,
    })),
    discount: toDiscount(discountType, discountValue),
    depositPercent: toDepositPercent(depositPercent),
  });

  const payload: QuoteFormInitial = {
    clientId,
    items: items.map(({ serviceId, description, unit, quantity, unitPrice }) => ({
      serviceId,
      description,
      unit,
      quantity,
      unitPrice,
    })),
    discountType,
    discountValue: discountType === "none" ? "" : discountValue,
    validityDays,
    depositPercent,
    terms,
  };

  useEffect(() => {
    keepDraft?.(payload);
  });

  const atLimit = items.length >= MAX_ITEMS;

  return (
    <StateForm
      state={state}
      action={formAction}
      onChange={onEdit}
      onSubmit={() => {
        setFinished(true);
        setSentKeys(items.map((item) => item.key));
      }}
      className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start"
    >
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
      <input type="hidden" name="version" value={state.values?.version || version || ""} />
      <div className="space-y-6">
        {notice ? <Alert tone="warning">{notice}</Alert> : null}

        <Card className="p-5">
          <SelectField
            label="Cliente"
            name="clientId"
            required
            value={clientId}
            onChange={(event) => setChosenClient(event.target.value)}
            error={errors.clientId}
          >
            <option value="">Escolha um cliente…</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </SelectField>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Itens</h2>
          {errors.items ? (
            <p data-field-error tabIndex={-1} className="mt-2 scroll-my-24 text-sm text-rose-700">
              {errors.items}
            </p>
          ) : null}

          {items.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">Nenhum item ainda. Escolha um serviço do catálogo ou adicione um item avulso.</p>
          ) : (
            <ul ref={itemList} className="mt-4 space-y-4">
              {items.map((item, index) => {
                const lineTotal = totals.lineTotals[index] ?? 0;
                const prefix = `items.${sentKeys.indexOf(item.key)}`;
                const id = `item-${item.key}`;
                return (
                  <li key={item.key}>
                    <fieldset className="rounded-lg border border-slate-200 p-4">
                      <legend className="px-1 text-sm font-semibold text-slate-700">Item {index + 1}</legend>
                      <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
                        <TextField
                          label="Descrição"
                          name={`${id}-description`}
                          value={item.description}
                          onChange={(event) => updateItem(item.key, { description: event.target.value })}
                          error={errors[`${prefix}.description`]}
                          maxLength={120}
                        />
                        <TextField
                          label="Unidade"
                          name={`${id}-unit`}
                          value={item.unit}
                          onChange={(event) => updateItem(item.key, { unit: event.target.value })}
                          error={errors[`${prefix}.unit`]}
                          maxLength={20}
                        />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[7rem_9rem_1fr_auto] sm:items-start">
                        <TextField
                          label="Quantidade"
                          name={`${id}-quantity`}
                          inputMode="decimal"
                          value={item.quantity}
                          onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                          error={errors[`${prefix}.quantity`]}
                          hint="Ex.: 1,5"
                        />
                        <TextField
                          label="Preço unitário (R$)"
                          name={`${id}-unitPrice`}
                          inputMode="decimal"
                          value={item.unitPrice}
                          onChange={(event) => updateItem(item.key, { unitPrice: event.target.value })}
                          error={errors[`${prefix}.unitPrice`]}
                          hint="Ex.: 85,00"
                        />
                        <p className="col-span-2 text-sm text-slate-600 sm:col-span-1 sm:pt-8 sm:text-right">
                          Total do item: <strong className="text-slate-900">{formatBRL(lineTotal)}</strong>
                        </p>
                        <Button
                          variant="danger"
                          className="col-span-2 sm:col-span-1 sm:mt-6"
                          aria-label={`Remover item ${index + 1}`}
                          onClick={() => removeItem(index)}
                        >
                          Remover
                        </Button>
                      </div>
                    </fieldset>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            {services.length > 0 ? (
              <SelectField
                label="Adicionar do catálogo"
                name="catalog"
                className="sm:flex-1"
                value=""
                disabled={atLimit}
                onKeyDown={openCatalog}
                onChange={(event) => addFromCatalog(event.target.value)}
              >
                <option value="">Escolha um serviço…</option>
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {formatBRL(service.defaultPriceCents)}
                  </option>
                ))}
              </SelectField>
            ) : null}
            <Button ref={addButton} variant="secondary" disabled={atLimit} onClick={() => addItem({})}>
              Adicionar item avulso
            </Button>
          </div>
          {atLimit ? <p className="mt-2 text-xs text-slate-500">Limite de {MAX_ITEMS} itens atingido.</p> : null}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Condições</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Tipo de desconto"
              name="discountType"
              value={discountType}
              onChange={(event) => setDiscountType(event.target.value as QuoteFormValues["discountType"])}
            >
              <option value="none">Sem desconto</option>
              <option value="percent">Percentual (%)</option>
              <option value="amount">Valor fixo (R$)</option>
            </SelectField>
            {discountType !== "none" ? (
              <TextField
                label={discountType === "percent" ? "Desconto (%)" : "Desconto (R$)"}
                name="discountValue"
                inputMode="decimal"
                value={discountValue}
                onChange={(event) => setDiscountValue(event.target.value)}
                error={errors.discountValue}
              />
            ) : null}
            <TextField
              label="Validade (dias)"
              name="validityDays"
              inputMode="numeric"
              value={validityDays}
              onChange={(event) => setValidityDays(event.target.value)}
              error={errors.validityDays}
              hint="Conta a partir do envio ao cliente."
            />
            <TextField
              label="Sinal (%)"
              name="depositPercent"
              inputMode="numeric"
              value={depositPercent}
              onChange={(event) => setDepositPercent(event.target.value)}
              error={errors.depositPercent}
              hint="0 para não cobrar sinal."
            />
          </div>
          <TextareaField
            label="Condições e observações"
            name="terms"
            rows={4}
            className="mt-4"
            value={terms}
            onChange={(event) => setTerms(event.target.value)}
            error={errors.terms}
            hint="Prazo de execução, forma de pagamento, garantia…"
          />
        </Card>
      </div>

      <section aria-label="Resumo do orçamento" className="lg:sticky lg:top-4">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Resumo</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="font-medium text-slate-900">{formatBRL(totals.subtotalCents)}</dd>
            </div>
            {totals.discountCents > 0 ? (
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Desconto</dt>
                <dd className="font-medium text-rose-700">− {formatBRL(totals.discountCents)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="font-semibold text-slate-900">{formatBRL(totals.totalCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Sinal ({toDepositPercent(depositPercent)}%)</dt>
              <dd className="font-medium text-slate-900">{formatBRL(totals.depositCents)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">Os valores finais são recalculados ao salvar.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <SubmitButton>Salvar orçamento</SubmitButton>
            <ButtonLink
              href={cancelHref}
              variant="ghost"
              onClick={(event) => {
                // With a modifier the link opens elsewhere and this page stays.
                setFinished(!(event.ctrlKey || event.metaKey || event.shiftKey));
              }}
            >
              Cancelar
            </ButtonLink>
          </div>
        </Card>
      </section>
    </StateForm>
  );
}
