import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCustomer, getSupplier, listCustomers, listSuppliers } from "../api/parties";
import { listProducts } from "../api/products";
import type { Party, Product } from "../api/types";
import { useShop } from "../lib/shop-context";
import { useDebounced } from "../lib/use-debounced";

function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open, onClose]);
  return ref;
}

export function partyLabel(party: Party) {
  if (!party.isCash || /^cash$/i.test(party.name.trim())) return party.name;
  return `${party.name} · Cash`;
}

export function ProductSearch({
  physicalOnly = false,
  placeholder = "Search product",
  onPick,
}: {
  physicalOnly?: boolean;
  placeholder?: string;
  onPick: (product: Product) => void;
}) {
  const { companyId } = useShop();
  const [text, setText] = useState("");
  const debounced = useDebounced(text);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const query = useQuery({
    queryKey: ["product-search", companyId, debounced, physicalOnly],
    queryFn: () => listProducts(companyId, { search: debounced, type: physicalOnly ? "physical" : undefined, isActive: "true", limit: 8, offset: 0 }),
    enabled: open && debounced.trim().length > 0,
  });
  const items = query.data?.items ?? [];

  useEffect(() => setActive(0), [debounced, items.length]);

  function choose(product: Product) {
    onPick(product);
    setText("");
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <input
        data-pos-search
        value={text}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        className="field-input w-full rounded-lg px-3 py-1.5 text-[13px]"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            return;
          }
          if (!open || items.length === 0) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((index) => (index + 1) % items.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => (index - 1 + items.length) % items.length);
          } else if (event.key === "Enter" && items[active]) {
            event.preventDefault();
            choose(items[active]);
          }
        }}
      />
      {open && debounced.trim() ? (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-white shadow-lg" role="listbox">
          {items.map((product, index) => (
            <button
              key={product.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`block w-full px-3 py-2 text-left ${index === active ? "bg-brand-tint" : "hover:bg-[#FAF9F6]"}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(product)}
            >
              <div className="text-[13px] font-medium">{product.name}</div>
              <div className="font-mono-code text-[11px] text-ink-muted">{product.sku} · {product.hsn}</div>
            </button>
          ))}
          {query.isFetched && items.length === 0 ? <div className="px-3 py-3 text-[12.5px] text-ink-muted">No products</div> : null}
        </div>
      ) : null}
    </div>
  );
}

export function PartySelect({
  kind,
  value,
  onChange,
}: {
  kind: "customer" | "supplier";
  value: string;
  onChange: (party: Party) => void;
}) {
  const { companyId } = useShop();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebounced(editing ? text : "");
  const close = useCallback(() => {
    setOpen(false);
    setEditing(false);
  }, []);
  const ref = useDismiss(open, close);
  const selected = useQuery({
    queryKey: [kind, companyId, "picked", value],
    queryFn: () => (kind === "customer" ? getCustomer(companyId, value) : getSupplier(companyId, value)),
    enabled: Boolean(value),
  });
  const query = useQuery({
    queryKey: [kind, companyId, "picker", debounced],
    queryFn: () => (kind === "customer" ? listCustomers : listSuppliers)(companyId, { search: debounced, isActive: "true", limit: 20, offset: 0 }),
    enabled: open,
  });
  const items = query.data?.items ?? [];
  useEffect(() => setActive(0), [debounced, items.length]);

  function choose(party: Party) {
    onChange(party);
    setText("");
    setEditing(false);
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <input
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        value={editing ? text : selected.data ? partyLabel(selected.data) : ""}
        placeholder={`Search ${kind}`}
        className="field-input w-full rounded-lg px-2.5 py-1.5 text-[13px]"
        onFocus={() => {
          setEditing(true);
          setText("");
          setOpen(true);
        }}
        onChange={(event) => {
          setEditing(true);
          setText(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            close();
            return;
          }
          if (!open || items.length === 0) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((index) => (index + 1) % items.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => (index - 1 + items.length) % items.length);
          } else if (event.key === "Enter" && items[active]) {
            event.preventDefault();
            choose(items[active]);
          }
        }}
      />
      {open ? (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-white shadow-lg" role="listbox">
          {items.map((party, index) => (
            <button
              key={party.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`block w-full px-3 py-2 text-left text-[13px] ${index === active ? "bg-brand-tint" : "hover:bg-[#FAF9F6]"}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(party)}
            >
              {partyLabel(party)}
            </button>
          ))}
          {query.isFetched && items.length === 0 ? <div className="px-3 py-3 text-[12.5px] text-ink-muted">No matches. Type a name to search the full list.</div> : null}
        </div>
      ) : null}
    </div>
  );
}
