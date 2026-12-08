import { useEffect, useState } from "react";
import { dismissToast, subscribeToasts, type ToastItem } from "../../lib/toast-bus";

export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-[320px] flex-col gap-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => dismissToast(item.id)}
          className={`toast-item pointer-events-auto rounded-lg px-3 py-2.5 text-left text-[12.5px] shadow-lg ${
            item.kind === "success" ? "bg-[#161816] text-white" : item.kind === "warning" ? "bg-[#9A5B13] text-white" : "bg-[#B42318] text-white"
          }`}
        >
          {item.message}
        </button>
      ))}
    </div>
  );
}
