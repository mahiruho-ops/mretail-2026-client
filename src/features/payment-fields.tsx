import type { PayMode } from "../api/types";
import { Field, Input, Select } from "../components/ui/ui";
import { CARD_NETWORKS, formatPaymentSummary, type PaymentDetailFields } from "../lib/payment-details";

export function PayModeSelect({
  value,
  disabled,
  className,
  onChange,
}: {
  value: PayMode;
  disabled?: boolean;
  className?: string;
  onChange: (mode: PayMode) => void;
}) {
  return (
    <Select className={className} disabled={disabled} value={value} onChange={(event) => onChange(event.target.value as PayMode)}>
      <option value="cash">Cash</option>
      <option value="upi">UPI</option>
      <option value="card">Card</option>
      <option value="bank">Bank</option>
    </Select>
  );
}

export function PaymentDetailInputs({
  mode,
  fields,
  disabled,
  onChange,
}: {
  mode: PayMode;
  fields: PaymentDetailFields;
  disabled?: boolean;
  onChange: (fields: PaymentDetailFields) => void;
}) {
  if (mode === "cash") return null;
  const set = (patch: Partial<PaymentDetailFields>) => onChange({ ...fields, ...patch });
  return (
    <div className="space-y-2">
      {mode === "upi" ? (
        <>
          <Field label="Reference / UTR (optional)">
            <Input disabled={disabled} maxLength={100} value={fields.referenceNo} onChange={(event) => set({ referenceNo: event.target.value })} />
          </Field>
          <Field label="UPI ID (optional)">
            <Input disabled={disabled} maxLength={100} placeholder="name@bank" value={fields.upiId} onChange={(event) => set({ upiId: event.target.value })} />
          </Field>
        </>
      ) : null}
      {mode === "card" ? (
        <>
          <Field label="Card last 4 digits (optional)">
            <Input
              disabled={disabled}
              className="font-mono-code"
              inputMode="numeric"
              maxLength={4}
              value={fields.cardLast4}
              onChange={(event) => set({ cardLast4: event.target.value.replace(/\D/g, "").slice(0, 4) })}
            />
          </Field>
          <Field label="Card network (optional)">
            <Select disabled={disabled} value={fields.cardNetwork} onChange={(event) => set({ cardNetwork: event.target.value })}>
              <option value="">—</option>
              {CARD_NETWORKS.map((network) => <option key={network.value} value={network.value}>{network.label}</option>)}
            </Select>
          </Field>
          <Field label="RRN / Auth code (optional)">
            <Input disabled={disabled} maxLength={100} value={fields.referenceNo} onChange={(event) => set({ referenceNo: event.target.value })} />
          </Field>
        </>
      ) : null}
      {mode === "bank" ? (
        <Field label="Reference / UTR / Cheque no. (optional)">
          <Input disabled={disabled} maxLength={100} value={fields.referenceNo} onChange={(event) => set({ referenceNo: event.target.value })} />
        </Field>
      ) : null}
    </div>
  );
}

export function PaymentSummaryText({ row }: { row: Parameters<typeof formatPaymentSummary>[0] }) {
  const text = formatPaymentSummary(row);
  if (row.mode === "cash") return <span>{text}</span>;
  return <span className="font-mono-code text-[12px]">{text}</span>;
}
