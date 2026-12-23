import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { checkoutBilling, downloadBillingInvoice, getBillingStatus, quoteBilling, verifyBilling } from "../../api/billing";
import { errorText } from "../../api/http";
import type { BillingOrder, BillingQuote, BillingStatusResponse, CompanyBilling } from "../../api/types";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Input, type Column } from "../../components/ui/ui";
import { formatDateShort, formatINR } from "../../lib/format";
import { loadRazorpay } from "../../lib/razorpay";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";

const METHOD_LABEL: Record<BillingOrder["paymentMethod"], string> = {
  razorpay: "Razorpay",
  manual: "Manual",
  free_coupon: "Free coupon",
};

const STATUS_LABEL: Record<BillingOrder["status"], string> = {
  paid: "Paid",
  created: "Created",
  failed: "Failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export function BillingPage() {
  const { companyId } = useShop();
  return <BillingWorkspace key={companyId} companyId={companyId} />;
}

function BillingWorkspace({ companyId }: { companyId: string }) {
  const { company } = useShop();
  const queryClient = useQueryClient();
  const owner = company.role === "owner";
  const status = useQuery({ queryKey: ["billing", companyId], queryFn: () => getBillingStatus(companyId) });
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponQuote, setCouponQuote] = useState<BillingQuote | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pollMessage, setPollMessage] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const pollStop = useRef<(() => void) | null>(null);
  const handlerStarted = useRef(false);
  const pendingOrderId = useRef<string | null>(null);

  useEffect(() => () => pollStop.current?.(), []);

  const quote = couponQuote ?? status.data?.quote ?? null;

  async function refreshBilling() {
    await queryClient.invalidateQueries({ queryKey: ["companies"] });
    await queryClient.invalidateQueries({ queryKey: ["billing", companyId] });
  }

  function stopPolling() {
    pollStop.current?.();
    pollStop.current = null;
    setPollMessage(null);
  }

  function startPolling(orderId: string) {
    stopPolling();
    let cancelled = false;
    let attempts = 0;
    let timer = 0;
    setPollMessage("Checking payment status…");
    const tick = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const next = await getBillingStatus(companyId);
        if (cancelled) return;
        const order = next.orders.find((item) => item.id === orderId);
        if (order?.status === "paid") {
          stopPolling();
          setAppliedCoupon(null);
          setCouponQuote(null);
          setCouponInput("");
          pushToast("success", "Subscription activated");
          await refreshBilling();
          return;
        }
        if (next.billing.status === "active") setPollMessage("Payment received, activating…");
        else setPollMessage("Checking payment status…");
      } catch (err) {
        if (!cancelled) setError(errorText(err));
      }
      if (cancelled) return;
      if (attempts >= 20) {
        stopPolling();
        setError("Payment is still pending. Refresh this page in a moment.");
        return;
      }
      timer = window.setTimeout(() => void tick(), 3000);
    };
    timer = window.setTimeout(() => void tick(), 3000);
    pollStop.current = () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }

  const applyCoupon = useMutation({
    mutationFn: () => quoteBilling(companyId, couponInput),
    onSuccess: (next) => {
      setCouponError(null);
      setCouponQuote(next);
      setAppliedCoupon(couponInput.trim().toUpperCase());
    },
    onError: (err) => setCouponError(errorText(err)),
  });

  const checkout = useMutation({
    mutationFn: () => checkoutBilling(companyId, appliedCoupon ?? undefined),
    onSuccess: async (result) => {
      setError(null);
      if (result.mode === "free_activated") {
        setAppliedCoupon(null);
        setCouponQuote(null);
        setCouponInput("");
        pushToast("success", "Subscription activated");
        await refreshBilling();
        return;
      }
      try {
        await loadRazorpay();
        if (!window.Razorpay) throw new Error("Razorpay Checkout did not load");
        handlerStarted.current = false;
        pendingOrderId.current = result.orderId;
        const checkoutUi = new window.Razorpay({
          key: result.keyId,
          order_id: result.razorpayOrderId,
          amount: result.amountPaise,
          currency: result.currency,
          name: result.companyName || "mRetail",
          description: result.description,
          prefill: result.prefill,
          handler: (response) => {
            handlerStarted.current = true;
            void verifyBilling(companyId, {
              orderId: result.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            })
              .then(async () => {
                setAppliedCoupon(null);
                setCouponQuote(null);
                setCouponInput("");
                pushToast("success", "Subscription activated");
                await refreshBilling();
              })
              .catch((err: unknown) => {
                setError(errorText(err));
                startPolling(result.orderId);
              });
          },
          modal: {
            ondismiss: () => {
              if (handlerStarted.current) return;
              if (pendingOrderId.current) startPolling(pendingOrderId.current);
            },
          },
        });
        checkoutUi.open();
      } catch (err) {
        setError(errorText(err));
      }
    },
    onError: (err) => setError(errorText(err)),
  });

  async function download(order: BillingOrder) {
    if (!order.invoiceNo) return;
    setDownloadingId(order.id);
    setError(null);
    try {
      await downloadBillingInvoice(companyId, order.id, order.invoiceNo);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setDownloadingId(null);
    }
  }

  const columns: Column<BillingOrder>[] = [
    { key: "date", header: "Date", render: (order) => formatIstDate(order.invoiceDate ?? order.createdAt) },
    { key: "invoice", header: "Invoice No", render: (order) => order.invoiceNo ?? "—" },
    {
      key: "plan",
      header: "Plan & Period",
      render: (order) => (
        <div>
          <div>{order.planName}</div>
          <div className="text-[12px] text-ink-muted">
            {order.periodStartsAt || order.periodEndsAt ? `${formatIstDate(order.periodStartsAt)} → ${formatIstDate(order.periodEndsAt)}` : "—"}
          </div>
        </div>
      ),
    },
    { key: "method", header: "Method", render: (order) => METHOD_LABEL[order.paymentMethod] },
    { key: "status", header: "Status", render: (order) => <OrderBadge status={order.status} /> },
    { key: "total", header: "Total", align: "right", render: (order) => formatINR(order.totalAmountPaise / 100) },
    {
      key: "pdf",
      header: "Invoice PDF",
      align: "right",
      render: (order) =>
        order.invoiceNo ? (
          <Button size="sm" disabled={downloadingId === order.id} onClick={() => void download(order)}>
            {downloadingId === order.id ? "Downloading…" : "Download PDF"}
          </Button>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Billing" />
      <PageBody>
        {status.isError ? <ErrorBanner message={errorText(status.error)} /> : null}
        <ErrorBanner message={error} />
        {pollMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4DFEE] bg-[#EEF2F9] px-3 py-2 text-[12.5px] text-[#2E4A7D]">
            <span>{pollMessage}</span>
            <Button size="sm" onClick={stopPolling}>
              Stop checking
            </Button>
          </div>
        ) : null}
        {status.data ? (
          <>
            <SubscriptionCard billing={status.data.billing} />
            <PlanCard
              data={status.data}
              quote={quote ?? status.data.quote}
              owner={owner}
              couponInput={couponInput}
              appliedCoupon={appliedCoupon}
              couponError={couponError}
              applying={applyCoupon.isPending}
              paying={checkout.isPending}
              onCouponInput={setCouponInput}
              onApply={() => applyCoupon.mutate()}
              onRemove={() => {
                setAppliedCoupon(null);
                setCouponQuote(null);
                setCouponError(null);
                setCouponInput("");
              }}
              onPay={() => checkout.mutate()}
            />
            <Card className="overflow-hidden">
              <div className="border-b border-[#ECEBE5] px-5 py-3 text-[14px] font-medium">Orders & invoices</div>
              <DataTable
                columns={columns}
                rows={status.data.orders}
                rowKey={(order) => order.id}
                empty={<EmptyState title="No orders yet" body="Paid subscriptions and complimentary activations will show up here." />}
              />
            </Card>
          </>
        ) : status.isLoading ? (
          <Card className="px-5 py-8 text-[13px] text-ink-muted">Loading billing…</Card>
        ) : null}
      </PageBody>
    </>
  );
}

function SubscriptionCard({ billing }: { billing: CompanyBilling }) {
  const renewing = billing.status === "active" || billing.status === "trialing";
  return (
    <Card className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[12px] font-medium tracking-[0.04em] text-[#7A7E78] uppercase">Current subscription</div>
          <div className="mt-1 text-[16px] font-semibold">{billing.planName ?? "No plan"}</div>
        </div>
        <BillingBadge billing={billing} />
      </div>
      <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-3">
        <div>
          <dt className="text-[12px] text-ink-muted">Validity</dt>
          <dd className="mt-0.5 tabular-nums">
            {billing.startsAt || billing.endsAt ? `${formatIstDate(billing.startsAt)} → ${formatIstDate(billing.endsAt)}` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-muted">Days remaining</dt>
          <dd className="mt-0.5 tabular-nums">{billing.daysRemaining > 0 ? `${billing.daysRemaining} ${billing.daysRemaining === 1 ? "day" : "days"} left` : "—"}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-muted">Ends</dt>
          <dd className="mt-0.5">{billing.endsAt ? `Expires on ${formatIstDate(billing.endsAt)}` : "—"}</dd>
        </div>
      </dl>
      {renewing ? (
        <p className="mt-3 text-[12.5px] text-ink-secondary">Renewing early adds 1 full year to your current end date — you keep every remaining day.</p>
      ) : null}
    </Card>
  );
}

function PlanCard({
  data,
  quote,
  owner,
  couponInput,
  appliedCoupon,
  couponError,
  applying,
  paying,
  onCouponInput,
  onApply,
  onRemove,
  onPay,
}: {
  data: BillingStatusResponse;
  quote: BillingQuote;
  owner: boolean;
  couponInput: string;
  appliedCoupon: string | null;
  couponError: string | null;
  applying: boolean;
  paying: boolean;
  onCouponInput: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
  onPay: () => void;
}) {
  const free = quote.totalAmountPaise === 0;
  const payBlocked = !data.onlinePaymentEnabled && !free;
  const label = free ? "Activate free" : data.billing.status === "active" ? "Renew now" : "Subscribe now";
  const interval = data.plan.intervalCount === 1 ? data.plan.intervalUnit : `${data.plan.intervalCount} ${data.plan.intervalUnit}s`;

  return (
    <Card className="px-5 py-4">
      <div className="text-[12px] font-medium tracking-[0.04em] text-[#7A7E78] uppercase">Subscribe / Renew</div>
      <div className="mt-1 text-[16px] font-semibold">{data.plan.name}</div>
      {data.plan.description ? <p className="mt-1 text-[13px] text-ink-secondary">{data.plan.description}</p> : null}
      <p className="mt-2 text-[13px] tabular-nums">
        {formatINR(data.plan.amountPaise / 100)} / {interval} + {data.plan.taxPercent}% GST
      </p>

      {owner ? (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-[180px] flex-1">
            <span className="mb-1 block text-[12px] font-medium text-ink-secondary">Coupon</span>
            <Input
              value={couponInput}
              onChange={(event) => onCouponInput(event.target.value.toUpperCase())}
              placeholder="COUPON CODE"
              autoCapitalize="characters"
            />
          </label>
          <Button disabled={!couponInput.trim() || applying} onClick={onApply}>
            {applying ? "Applying…" : "Apply"}
          </Button>
          {appliedCoupon ? <Button onClick={onRemove}>Remove</Button> : null}
        </div>
      ) : (
        <p className="mt-3 text-[12.5px] text-ink-muted">Only the owner can apply a coupon or pay for this business.</p>
      )}
      {couponError ? <div className="mt-2"><ErrorBanner message={couponError} /></div> : null}
      {quote.notice ? (
        <div className="mt-3 rounded-lg border border-[#D4DFEE] bg-[#EEF2F9] px-3 py-2 text-[12.5px] text-[#2E4A7D]">{quote.notice}</div>
      ) : null}

      <table className="mt-4 w-full text-[13px]">
        <tbody className="divide-y divide-[#F0EFE9]">
          <PriceRow label="Base price" value={formatINR(quote.amounts.base)} />
          {quote.seasonalDiscountPaise > 0 ? (
            <PriceRow label={quote.seasonalOffer?.name ?? "Seasonal discount"} value={`- ${formatINR(quote.amounts.seasonalDiscount)}`} />
          ) : null}
          {quote.couponDiscountPaise > 0 ? (
            <PriceRow label={quote.couponOffer?.code ?? "Coupon"} value={`- ${formatINR(quote.amounts.couponDiscount)}`} />
          ) : null}
          <PriceRow label="Taxable amount" value={formatINR(quote.amounts.taxable)} />
          {quote.supplyType === "intra" ? (
            <>
              <PriceRow label={`CGST (${quote.taxPercent / 2}%)`} value={formatINR(quote.amounts.cgst)} />
              <PriceRow label={`SGST (${quote.taxPercent / 2}%)`} value={formatINR(quote.amounts.sgst)} />
            </>
          ) : (
            <PriceRow label={`IGST (${quote.taxPercent}%)`} value={formatINR(quote.amounts.igst)} />
          )}
          <tr>
            <td className="py-2 font-semibold">Total payable</td>
            <td className="py-2 text-right font-semibold tabular-nums">{formatINR(quote.amounts.total)}</td>
          </tr>
        </tbody>
      </table>

      {owner ? (
        <div className="mt-4">
          <Button variant="primary" disabled={paying || payBlocked} onClick={onPay}>
            {paying ? "Starting…" : label}
          </Button>
          {payBlocked ? (
            <p className="mt-2 text-[12.5px] text-ink-muted">Online payments are currently unavailable. Please contact support to activate this business.</p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function PriceRow({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <td className="py-2 text-ink-secondary">{label}</td>
      <td className="py-2 text-right tabular-nums">{value}</td>
    </tr>
  );
}

function BillingBadge({ billing }: { billing: CompanyBilling }) {
  if (billing.inGracePeriod) return <Badge tone="draft">Grace period</Badge>;
  if (billing.status === "trialing") return <Badge tone="info">Trialing</Badge>;
  if (billing.status === "active") return <Badge tone="posted">Active</Badge>;
  if (billing.status === "expired") return <Badge tone="danger">Expired</Badge>;
  return <Badge tone="neutral">No subscription</Badge>;
}

function OrderBadge({ status }: { status: BillingOrder["status"] }) {
  const tone = status === "paid" ? "posted" : status === "created" ? "draft" : status === "failed" || status === "cancelled" ? "danger" : "neutral";
  return <Badge tone={tone}>{STATUS_LABEL[status]}</Badge>;
}

function formatIstDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return formatDateShort(iso);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return formatDateShort(day);
}
