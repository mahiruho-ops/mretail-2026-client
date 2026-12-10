import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { createPayment, postPayment } from "../api/purchases";
import { createReceipt, postReceipt } from "../api/sales";
import { errorText } from "../api/http";
import type { PayMode } from "../api/types";
import { Button, ErrorBanner, Field, Input, Modal } from "../components/ui/ui";
import { formatINR, moneyNumber, todayISO } from "../lib/format";
import { emptyPaymentDetails, paymentDetailsPayload, validatePaymentDetails, type PaymentDetailFields } from "../lib/payment-details";
import { useShop } from "../lib/shop-context";
import { pushToast } from "../lib/toast-bus";
import { PayModeSelect, PaymentDetailInputs } from "./payment-fields";

export function RecordReceiptModal({
  open,
  invoiceId,
  due,
  label,
  onClose,
  leading,
  resetKey,
}: {
  open: boolean;
  invoiceId: string;
  due: number;
  label: string;
  onClose: () => void;
  leading?: ReactNode;
  resetKey?: string;
}) {
  return (
    <SettlementModal
      open={open}
      title={`Record receipt${label ? ` · ${label}` : ""}`}
      due={due}
      resetKey={resetKey ?? invoiceId}
      leading={leading}
      onClose={onClose}
      beforeSubmit={invoiceId ? undefined : () => "Choose a posted invoice"}
      onSubmit={async (companyId, values) => {
        const created = await createReceipt(companyId, {
          saleInvoiceId: invoiceId,
          docDate: values.docDate,
          mode: values.mode,
          amount: values.amount,
          note: values.note || undefined,
          ...paymentDetailsPayload(values.mode, values),
        });
        await postReceipt(companyId, created.id);
      }}
    />
  );
}

export function RecordPaymentModal({
  open,
  billId,
  due,
  label,
  onClose,
  leading,
  resetKey,
}: {
  open: boolean;
  billId: string;
  due: number;
  label: string;
  onClose: () => void;
  leading?: ReactNode;
  resetKey?: string;
}) {
  return (
    <SettlementModal
      open={open}
      title={`Record payment${label ? ` · ${label}` : ""}`}
      due={due}
      resetKey={resetKey ?? billId}
      leading={leading}
      onClose={onClose}
      beforeSubmit={billId ? undefined : () => "Choose a posted bill"}
      onSubmit={async (companyId, values) => {
        const created = await createPayment(companyId, {
          purchaseBillId: billId,
          docDate: values.docDate,
          mode: values.mode,
          amount: values.amount,
          note: values.note || undefined,
          ...paymentDetailsPayload(values.mode, values),
        });
        await postPayment(companyId, created.id);
      }}
    />
  );
}

function SettlementModal({
  open,
  title,
  due,
  onClose,
  onSubmit,
  leading,
  resetKey = "",
  beforeSubmit,
}: {
  open: boolean;
  title: string;
  due: number;
  onClose: () => void;
  onSubmit: (companyId: string, values: { docDate: string; mode: PayMode; amount: number; note: string } & PaymentDetailFields) => Promise<void>;
  leading?: ReactNode;
  resetKey?: string;
  beforeSubmit?: () => string | undefined;
}) {
  const { companyId } = useShop();
  const queryClient = useQueryClient();
  const [docDate, setDocDate] = useState(todayISO());
  const [mode, setMode] = useState<PayMode>("cash");
  const [details, setDetails] = useState<PaymentDetailFields>(emptyPaymentDetails);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const detailError = validatePaymentDetails(mode, details);
  useEffect(() => {
    if (!open) return;
    setDocDate(todayISO());
    setMode("cash");
    setDetails(emptyPaymentDetails());
    setAmount(due > 0 ? moneyNumber(due).toFixed(2) : "");
    setNote("");
    setError(null);
  }, [open, resetKey, due]);

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={pending || Boolean(detailError)}
            onClick={async () => {
              const blocked = beforeSubmit?.();
              if (blocked) {
                setError(blocked);
                return;
              }
              const value = moneyNumber(Number(amount));
              if (!(value > 0)) {
                setError("Amount must be greater than 0");
                return;
              }
              if (value - due > 0.001) {
                setError(`Amount cannot exceed due ${formatINR(due)}`);
                return;
              }
              if (detailError) {
                setError(detailError);
                return;
              }
              setPending(true);
              try {
                await onSubmit(companyId, { docDate, mode, amount: value, note: note.trim(), ...details });
                await queryClient.invalidateQueries();
                pushToast("success", "Posted");
                onClose();
              } catch (err) {
                setError(errorText(err));
              } finally {
                setPending(false);
              }
            }}
          >
            Save and post
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {leading}
        <ErrorBanner message={error} />
        <p className="text-[12.5px] text-ink-secondary">Remaining due {formatINR(due)}</p>
        <Field label="Date"><Input type="date" value={docDate} onChange={(event) => setDocDate(event.target.value)} /></Field>
        <Field label="Mode">
          <PayModeSelect value={mode} onChange={setMode} />
        </Field>
        <PaymentDetailInputs mode={mode} fields={details} onChange={setDetails} />
        {detailError ? <p className="text-[12px] text-[#B42318]">{detailError}</p> : null}
        <Field label="Amount">
          <div className="flex gap-2">
            <Input value={amount} inputMode="decimal" onChange={(event) => setAmount(event.target.value)} />
            <Button onClick={() => setAmount(moneyNumber(due).toFixed(2))}>Exact</Button>
          </div>
        </Field>
        <Field label="Note"><Input value={note} onChange={(event) => setNote(event.target.value)} /></Field>
      </div>
    </Modal>
  );
}
