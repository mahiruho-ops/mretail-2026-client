import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { DocStatus, SupplyType } from "../api/types";
import { Badge } from "../components/ui/ui";
import { formatINR } from "../lib/format";

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono-code text-[12px] text-ink-secondary">{children}</span>;
}

export function Money({ value }: { value: number }) {
  return <span className="tabular-nums">{formatINR(value)}</span>;
}

export function StatusBadge({ status }: { status: DocStatus | "active" | "inactive" }) {
  if (status === "posted" || status === "active") return <Badge tone="posted">{status === "posted" ? "Posted" : "Active"}</Badge>;
  if (status === "draft") return <Badge tone="draft">Draft</Badge>;
  return <Badge tone="neutral">Inactive</Badge>;
}

export function DueText({ status, due }: { status: DocStatus; due: number | null }) {
  if (status === "draft" || due === null) return <span className="text-ink-muted">Draft</span>;
  if (due <= 0.001) return <span className="text-[#136F48]">Settled</span>;
  return <span className="text-[#9A5B13] tabular-nums">{formatINR(due)}</span>;
}

export function SupplyText({ supply }: { supply: SupplyType | null }) {
  if (!supply) return <span className="text-ink-muted">—</span>;
  return supply === "inter" ? <Badge tone="info" chip>IGST</Badge> : <Badge tone="neutral" chip>CGST+SGST</Badge>;
}

export function DocNo({ docNo, href }: { docNo: string | null; href?: string }) {
  const label = docNo ? <Mono>{docNo}</Mono> : <span className="text-ink-muted">Draft</span>;
  return href ? <Link to={href} className="hover:underline">{label}</Link> : label;
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[220px] flex-1">
      <input
        data-search
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="field-input w-full rounded-lg py-1.5 pr-10 pl-3 text-[13px] placeholder:text-[#8C908A]"
      />
      <kbd className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-[#E2E1DB] bg-[#F1F1EC] px-1.5 py-0.5 font-mono-code text-[10.5px] text-[#8A8E88]">/</kbd>
    </div>
  );
}
