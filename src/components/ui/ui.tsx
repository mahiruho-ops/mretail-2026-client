import { X } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

const icon = { strokeWidth: 1.75 };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({ variant = "secondary", size = "md", className = "", type = "button", ...props }: ButtonProps) {
  const sizes = size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-3.5 py-1.5 text-[12.5px]";
  const variants = {
    primary: "bg-brand text-white hover:bg-brand-hover border border-transparent",
    secondary: "bg-white text-ink border border-control-border hover:bg-surface-subtle",
    ghost: "bg-transparent text-ink-secondary border border-transparent hover:bg-surface-subtle",
    danger: "bg-white text-danger border border-danger-border hover:bg-danger-bg",
  }[variant];
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-subtle disabled:text-ink-secondary disabled:hover:bg-surface-subtle ${sizes} ${variants} ${className}`}
      {...props}
    />
  );
}

const tones = {
  posted: "text-posted bg-posted-bg border-posted-border",
  draft: "text-draft bg-draft-bg border-draft-border",
  danger: "text-danger bg-danger-bg border-danger-border",
  info: "text-info bg-info-bg border-info-border",
  neutral: "text-neutral bg-neutral-bg border-neutral-border",
  brand: "text-brand bg-brand-tint border-brand-border",
};

export function Badge({ tone = "neutral", children, chip = false }: { tone?: keyof typeof tones; children: ReactNode; chip?: boolean }) {
  return (
    <span className={`inline-flex items-center border font-medium ${chip ? "rounded-md px-1.5 py-0.5 text-[11px]" : "rounded-full px-2 py-0.5 text-[11.5px]"} ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`ledger-card rounded-xl ${className}`}>{children}</section>;
}

export function Field({ label, hint, error, children }: { label?: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      {label ? <span className="block text-[12px] font-medium text-ink-secondary">{label}</span> : null}
      {children}
      {error ? <span className="block text-[12px] text-danger">{error}</span> : null}
      {!error && hint ? <span className="block text-[11.5px] text-ink-muted">{hint}</span> : null}
    </label>
  );
}

const WIDTH_CLASS = /(?:^|\s)(?:w-|min-w-|max-w-)/;

function controlClass(className?: string, extra = "") {
  const passed = className ?? "";
  const width = WIDTH_CLASS.test(passed) ? "" : "w-full";
  return ["field-input", width, "rounded-lg px-2.5 py-1.5 text-[13px] placeholder:text-ink-muted", extra, passed].filter(Boolean).join(" ");
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={controlClass(className)} />;
}

export function TextArea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={controlClass(className, "min-h-20")} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={controlClass(className, "cursor-pointer")} />;
}

export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; label?: string }) {
  const track = disabled ? (checked ? "bg-ink-secondary" : "bg-border-strong") : checked ? "bg-brand" : "bg-control-border";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:cursor-not-allowed"
    >
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${track} ${disabled ? "ring-1 ring-border-strong" : ""}`}>
        <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""} ${disabled ? "border border-border-strong" : ""}`} />
      </span>
      {label ? <span className="text-[13px] text-ink">{label}</span> : null}
    </button>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="seg-track inline-flex rounded-lg text-[12px] font-medium">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          className={`seg-btn rounded-md px-2.5 py-1 whitespace-nowrap disabled:cursor-not-allowed disabled:text-ink-muted ${value === option.value ? "active" : "text-ink-secondary hover:text-ink"}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 py-10" onMouseDown={onClose}>
      <div
        className={`ledger-card w-full rounded-xl bg-white ${wide ? "max-w-3xl" : "max-w-lg"}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h2>
          <button type="button" className="text-ink-muted hover:text-ink" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" {...icon} />
          </button>
        </div>
        <div className="px-4 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-border bg-surface-subtle px-4 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function SlideOverDrawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <div className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-black/25 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <aside
        className={`absolute top-0 right-0 flex h-full w-full max-w-[540px] flex-col bg-white shadow-xl transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}
        style={{ transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }}
      >
        <div className="flex h-[60px] items-center justify-between border-b border-border px-5">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="text-ink-muted hover:text-ink">
            <X className="h-4 w-4" {...icon} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </aside>
    </div>
  );
}

export type Column<T> = {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-border bg-surface-subtle text-[11px] font-medium tracking-[0.04em] text-ink-secondary uppercase">
            {columns.map((column) => (
              <th key={column.key} className={`px-3 py-2.5 first:pl-5 last:pr-5 ${column.align === "right" ? "text-right" : "text-left"}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-[13px]">
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.key} className="px-3 py-3 first:pl-5 last:pr-5">
                      <div className="h-3.5 animate-pulse rounded bg-border" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr key={rowKey(row)} className="hover:bg-surface-subtle">
                  {columns.map((column) => (
                    <td key={column.key} className={`px-3 py-2.5 align-top first:pl-5 last:pr-5 ${column.align === "right" ? "text-right tabular-nums" : ""}`}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 ? <div className="px-6 py-14 text-center">{empty}</div> : null}
    </div>
  );
}

export function Pagination({
  total,
  limit,
  offset,
  onChange,
  sizes = [10, 25, 50],
}: {
  total: number;
  limit: number;
  offset: number;
  onChange: (next: { limit: number; offset: number }) => void;
  sizes?: number[];
}) {
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle px-5 py-3 text-[12.5px]">
      <div className="flex items-center gap-3 text-ink-secondary">
        <span className="tabular-nums">
          Showing {from}–{to} of {total}
        </span>
        <span className="text-border-strong">·</span>
        <label className="inline-flex items-center gap-1.5">
          Rows
          <select
            className="field-input cursor-pointer rounded-md px-2 py-0.5 text-[12px]"
            value={limit}
            onChange={(event) => onChange({ limit: Number(event.target.value), offset: 0 })}
          >
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-1">
        <Button size="sm" disabled={page <= 1} onClick={() => onChange({ limit, offset: Math.max(0, offset - limit) })}>
          Previous
        </Button>
        <span className="px-2 tabular-nums text-ink-secondary">
          {page} / {pages}
        </span>
        <Button size="sm" disabled={page >= pages} onClick={() => onChange({ limit, offset: offset + limit })}>
          Next
        </Button>
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div>
      <div className="text-[14px] font-medium text-ink">{title}</div>
      <p className="mt-1 text-[12.5px] text-ink-muted">{body}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[12.5px] text-danger">{message}</div>;
}
