import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatDateShort } from "../../lib/format";
import { useShop } from "../../lib/shop-context";

export function BillingBanner() {
  const { company } = useShop();
  const location = useLocation();
  const billing = company.billing;
  const owner = company.role === "owner";
  const onBilling = location.pathname === "/billing";

  if (billing.readOnly) {
    const reason = billing.status === "none" ? "this business has no active subscription" : "your subscription has ended";
    return (
      <Banner tone="danger">
        <span>Read-only mode — {reason}. Viewing, printing, and exports remain available.</span>
        {onBilling ? null : (
          <Link to="/billing" className="shrink-0 font-medium underline">
            Subscribe now
          </Link>
        )}
      </Banner>
    );
  }

  if (billing.inGracePeriod) {
    return (
      <Banner tone="amber">
        <span>Subscription ended — grace period active. Renew now to avoid read-only mode.</span>
        <Link to="/billing" className="shrink-0 font-medium underline">
          Renew now
        </Link>
      </Banner>
    );
  }

  if (billing.status === "trialing") {
    const days = billing.daysRemaining === 1 ? "day" : "days";
    return (
      <Banner tone="trial">
        <span>
          Free trial — {billing.daysRemaining} {days} left (ends {formatBillingDate(billing.endsAt)})
        </span>
        <Link to="/billing" className="shrink-0 font-medium underline">
          {owner ? "Subscribe" : "View billing"}
        </Link>
      </Banner>
    );
  }

  if (billing.status === "active" && billing.daysRemaining <= 15) {
    const days = billing.daysRemaining === 1 ? "day" : "days";
    return (
      <Banner tone="amber">
        <span>
          Subscription expires in {billing.daysRemaining} {days} ({formatBillingDate(billing.endsAt)})
        </span>
        <Link to="/billing" className="shrink-0 font-medium underline">
          Renew now
        </Link>
      </Banner>
    );
  }

  return null;
}

function Banner({ tone, children }: { tone: "trial" | "amber" | "danger"; children: ReactNode }) {
  const styles = {
    trial: "border-border bg-surface-subtle text-ink-secondary",
    amber: "border-draft-border bg-draft-bg text-draft",
    danger: "border-danger-border bg-danger-bg text-danger",
  }[tone];
  return (
    <div className={`no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[12.5px] sm:px-7 ${styles}`}>
      {children}
    </div>
  );
}

function formatBillingDate(iso: string | null): string {
  if (!iso) return "—";
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
  return formatDateShort(day);
}
