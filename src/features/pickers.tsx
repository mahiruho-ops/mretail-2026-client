import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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

function revealActiveOption(list: HTMLDivElement) {
  const option = list.querySelector<HTMLElement>('[aria-selected="true"]');
  if (!option) return;
  const top = list.getBoundingClientRect().top + list.clientTop;
  const bottom = top + list.clientHeight;
  const row = option.getBoundingClientRect();
  if (row.top < top) list.scrollTop -= top - row.top;
  else if (row.bottom > bottom) list.scrollTop += row.bottom - bottom;
}

function useActiveOptionScroll(open: boolean, active: number, itemCount: number) {
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open && itemCount && listRef.current) revealActiveOption(listRef.current);
  }, [open, active, itemCount]);
  return listRef;
}

export function partyLabel(party: Party) {
  if (!party.isCash || /^cash$/i.test(party.name.trim())) return party.name;
  return `${party.name} · Cash`;
}

export function ProductSearch({
  physicalOnly = false,
  floating = false,
  placeholder = "Search product",
  onPick,
}: {
  physicalOnly?: boolean;
  floating?: boolean;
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
  const showList = open && debounced.trim().length > 0;
  const listRef = useActiveOptionScroll(showList, active, items.length);

  // The stacked POS pane can end just below the input. Keep the list in the
  // same DOM subtree for dismissal, but position it outside the pane's clip.
  useLayoutEffect(() => {
    const anchor = ref.current;
    const list = listRef.current;
    if (!floating || !showList || !anchor || !list) return;
    const place = (scroller?: HTMLElement) => {
      const rect = anchor.getBoundingClientRect();
      const clip = scroller?.getBoundingClientRect();
      if (clip && (rect.bottom <= clip.top || rect.top >= clip.bottom)) {
        close();
        return;
      }
      const gap = 4;
      const maxHeight = 256;
      const below = window.innerHeight - rect.bottom - gap;
      const above = rect.top - gap;
      const flip = below < maxHeight && above > below;
      list.style.left = `${rect.left}px`;
      list.style.width = `${rect.width}px`;
      list.style.top = flip ? "auto" : `${rect.bottom + gap}px`;
      list.style.bottom = flip ? `${window.innerHeight - rect.top + gap}px` : "auto";
      list.style.maxHeight = `${Math.min(maxHeight, flip ? above : below)}px`;
      revealActiveOption(list);
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.contains(anchor)) place(event.target);
    };
    const onResize = () => place();
    place();
    const observer = new ResizeObserver(onResize);
    observer.observe(anchor);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [floating, showList, ref, listRef, close]);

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
      {showList ? (
        <div ref={listRef} className={`${floating ? "fixed" : "absolute mt-1"} z-20 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-white shadow-lg`} role="listbox">
          {items.map((product, index) => (
            <button
              key={product.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`focus-inset block w-full px-3 py-2 text-left ${index === active ? "bg-brand-tint shadow-[inset_3px_0_0_var(--brand)]" : "hover:bg-surface-subtle"}`}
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
  const listRef = useActiveOptionScroll(open, active, items.length);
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
        <div ref={listRef} className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-white shadow-lg" role="listbox">
          {items.map((party, index) => (
            <button
              key={party.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`focus-inset block w-full px-3 py-2 text-left text-[13px] ${index === active ? "bg-brand-tint shadow-[inset_3px_0_0_var(--brand)]" : "hover:bg-surface-subtle"}`}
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
