type ToastKind = "success" | "warning" | "error";

export type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
};

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(items);
}

export function pushToast(kind: ToastKind, message: string) {
  const id = nextId;
  nextId += 1;
  items = [...items, { id, kind, message }];
  emit();
  window.setTimeout(() => dismissToast(id), kind === "error" ? 7000 : 4200);
}

export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

export function subscribeToasts(listener: Listener) {
  listeners.add(listener);
  listener(items);
  return () => {
    listeners.delete(listener);
  };
}
