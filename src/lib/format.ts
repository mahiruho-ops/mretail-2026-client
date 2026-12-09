const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return inr.format(value);
}

const rateFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/** Base-unit MRP can carry four decimals (for example ₹100 / 12). */
export function formatRate(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return rateFormat.format(value);
}

export function formatQty(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 1000) / 1000;
  return rounded.toFixed(3).replace(/\.?0+$/, "");
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Calendar date in Asia/Kolkata. Never use `toISOString().slice(0, 10)`. */
export function todayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const todayIST = todayISO;

export function financialYear(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function moneyNumber(value: number): number {
  return roundHalfAway(value, 2);
}

export function qtyNumber(value: number): number {
  return roundHalfAway(value, 3);
}

/** Matches PostgreSQL `round(numeric, scale)`: half away from zero. */
export function roundHalfAway(value: number, scale: number): number {
  const sign = value < 0 ? -1 : 1;
  const factor = 10 ** scale;
  const shifted = Math.abs(value) * factor;
  const rounded = Math.floor(shifted + 0.5 + 1e-10);
  return (sign * rounded) / factor;
}
