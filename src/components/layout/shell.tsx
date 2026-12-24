import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Menu, Plus, Search } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { getMe } from "../../api/auth";
import { createCompany } from "../../api/companies";
import { errorText } from "../../api/http";
import { CompanyFields, companyPayload, emptyCompanyForm, type CompanyFormState } from "../forms/CompanyFields";
import { BillingBanner } from "../billing/BillingBanner";
import { Button, ErrorBanner, Modal } from "../ui/ui";
import { financialYear, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { canGoBack } from "../../lib/use-url-filters";
import { COMMANDS, NAV } from "./nav";

type ShellApi = { openNav: () => void; openPalette: () => void };

const ShellContext = createContext<ShellApi>({ openNav: () => undefined, openPalette: () => undefined });

export function useShell() {
  return useContext(ShellContext);
}

export function OperationsShell() {
  const shop = useShop();
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const fy = financialYear(todayISO());
  const api = useMemo<ShellApi>(() => ({ openNav: () => setNavOpen(true), openPalette: () => setPaletteOpen(true) }), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "/" && !isTyping(event.target)) {
        const search = document.querySelector<HTMLInputElement>("[data-search]");
        if (search) {
          event.preventDefault();
          search.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ShellContext.Provider value={api}>
      <div className="flex min-h-screen bg-canvas">
        <Sidebar
          className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen"
          fy={fy}
          me={me.data}
          onNewShop={() => setShopOpen(true)}
          onNavigate={() => setNavOpen(false)}
          onPalette={() => setPaletteOpen(true)}
        />
        {navOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button className="absolute inset-0 bg-black/30" aria-label="Close menu" onClick={() => setNavOpen(false)} />
            <Sidebar
              className="absolute inset-y-0 left-0 flex shadow-xl"
              fy={fy}
              me={me.data}
              onNewShop={() => setShopOpen(true)}
              onNavigate={() => setNavOpen(false)}
              onPalette={() => {
                setNavOpen(false);
                setPaletteOpen(true);
              }}
            />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <BillingBanner />
          <Outlet />
        </div>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <NewShopModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        onCreated={(id) => {
          shop.setCompanyId(id);
          setShopOpen(false);
        }}
      />
    </ShellContext.Provider>
  );
}

function Sidebar({
  className,
  fy,
  me,
  onNewShop,
  onNavigate,
  onPalette,
}: {
  className: string;
  fy: string;
  me?: { fullName: string; email: string; appVersion?: string };
  onNewShop: () => void;
  onNavigate: () => void;
  onPalette: () => void;
}) {
  return (
    <aside className={`w-[244px] shrink-0 flex-col border-r border-border bg-sidebar ${className}`}>
      <div className="flex h-[60px] items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-semibold tracking-[-0.03em]">mRetail</span>
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono-code text-[11px] text-ink-secondary">FY {fy}</span>
        </div>
        <button type="button" onClick={onPalette} className="rounded-md border border-control-border bg-white px-1.5 py-0.5 font-mono-code text-[10.5px] text-ink-muted">
          Ctrl K
        </button>
      </div>
      <div className="px-3 pb-3">
        <ShopSwitcher onNewShop={onNewShop} />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {NAV.map((group) => (
          <div key={group.label ?? "top"}>
            {group.label ? <div className="px-2 pb-1 text-[11px] font-medium tracking-[0.04em] text-ink-muted uppercase">{group.label}</div> : null}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `focus-inset flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] ${isActive ? "bg-brand-tint font-medium text-ink shadow-[inset_3px_0_0_var(--brand)]" : "text-ink-secondary hover:bg-surface-subtle"}`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint ? <span className="font-mono-code text-[10.5px] text-ink-muted">{item.hint}</span> : null}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-border px-4 py-3">
        <div className="truncate text-[13px] font-medium">{me?.fullName || "Signed in"}</div>
        <div className="truncate text-[11.5px] text-ink-muted">{me?.email}</div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] text-ink-secondary">Owner</span>
          {me?.appVersion ? <span className="font-mono-code text-[11px] text-ink-muted">v{me.appVersion}</span> : null}
        </div>
      </div>
    </aside>
  );
}

function ShopSwitcher({ onNewShop }: { onNewShop: () => void }) {
  const { companies, company, setCompanyId } = useShop();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} className="w-full rounded-lg border border-control-border bg-white px-3 py-2 text-left">
        <div className="truncate text-[13px] font-medium">{company.legalName}</div>
        <div className="truncate font-mono-code text-[11px] text-ink-muted">
          {company.gstin} · {company.stateName} ({company.stateCode})
        </div>
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-border bg-white p-1 shadow-lg">
          {companies.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`block w-full rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-surface-subtle ${item.id === company.id ? "bg-brand-tint shadow-[inset_3px_0_0_var(--brand)]" : ""}`}
              onClick={() => {
                setCompanyId(item.id);
                setOpen(false);
              }}
            >
              <div className="flex items-center gap-1.5">
                <div className="min-w-0 truncate font-medium">{item.legalName}</div>
                {item.billing.readOnly ? <span className="shrink-0 rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] text-ink-secondary">Read-only</span> : item.billing.status === "trialing" ? <span className="shrink-0 rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] text-ink-secondary">Trial</span> : null}
              </div>
              <div className="truncate font-mono-code text-[11px] text-ink-muted">{item.gstin}</div>
            </button>
          ))}
          <button
            type="button"
            className="mt-1 flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[12.5px] font-medium text-brand hover:bg-surface-subtle"
            onClick={() => {
              setOpen(false);
              onNewShop();
            }}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} /> New shop
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const items = COMMANDS.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  return (
    <Modal open={open} title="Jump to" onClose={onClose}>
      <div className="relative mb-3">
        <Search className="absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.75} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search pages"
          className="field-input w-full rounded-lg py-1.5 pr-3 pl-8 text-[13px]"
        />
      </div>
      <div className="max-h-72 space-y-0.5 overflow-y-auto">
        {items.map((item) => (
          <button
            key={item.to}
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-surface-subtle"
            onClick={() => {
              navigate(item.to);
              onClose();
            }}
          >
            <item.icon className="h-4 w-4 text-ink-secondary" strokeWidth={1.75} />
            {item.label}
          </button>
        ))}
        {items.length === 0 ? <div className="px-2 py-6 text-center text-[12.5px] text-ink-muted">No matching page</div> : null}
      </div>
    </Modal>
  );
}

function NewShopModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CompanyFormState>(emptyCompanyForm);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (open) {
      setForm(emptyCompanyForm());
      setError(null);
    }
  }, [open]);
  return (
    <Modal
      open={open}
      title="New shop"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={pending}
            onClick={async () => {
              const payload = companyPayload(form);
              if (!payload.ok) {
                setError(payload.message);
                return;
              }
              setPending(true);
              try {
                const company = await createCompany(payload.body);
                await queryClient.invalidateQueries({ queryKey: ["companies"] });
                pushToast("success", `${company.legalName} created`);
                onCreated(company.id);
              } catch (err) {
                setError(errorText(err));
              } finally {
                setPending(false);
              }
            }}
          >
            Create shop
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <ErrorBanner message={error} />
        <CompanyFields form={form} onChange={setForm} />
      </div>
    </Modal>
  );
}

export function PageHeader({ title, meta, actions, backTo }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode; backTo?: string }) {
  const { openNav } = useShell();
  const navigate = useNavigate();
  return (
    <header className="no-print sticky top-0 z-20 border-b border-border bg-canvas/90 backdrop-blur-sm">
      <div className="mx-auto flex h-[60px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-2.5">
          <button type="button" className="rounded-lg p-1.5 text-ink-secondary hover:bg-white lg:hidden" onClick={openNav} aria-label="Open menu">
            <Menu className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {backTo ? (
            <button
              type="button"
              onClick={() => (canGoBack() ? navigate(-1) : navigate(backTo))}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-control-border bg-white px-2 py-1 text-[12px] font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              aria-label="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Back</span>
            </button>
          ) : null}
          <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em]">{title}</h1>
          {meta}
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
    </header>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[1320px] space-y-4 px-4 py-6 sm:px-7">{children}</div>;
}

export function PosShell() {
  return (
    <div className="flex h-screen flex-col bg-canvas">
      <BillingBanner />
      <div className="min-h-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}
