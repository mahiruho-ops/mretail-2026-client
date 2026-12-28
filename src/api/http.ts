import { emitSubscriptionRequired } from "../lib/billing-bus";
import { pushToast } from "../lib/toast-bus";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/mretail/api";
const AUTH_UI_URL = import.meta.env.VITE_AUTH_UI_URL || "http://localhost:3000";

export class ApiError extends Error {
  status: number;
  messages: string[];
  code?: string;

  constructor(status: number, messages: string[], code?: string) {
    super(messages[0] ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
    this.code = code;
  }
}

export class RateLimitError extends ApiError {
  retryAfter: number | null;

  constructor(message: string, retryAfter: number | null) {
    super(429, [message]);
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

let redirecting = false;

function redirectToAuth(): Promise<never> {
  if (!redirecting) {
    redirecting = true;
    const redirect = encodeURIComponent(window.location.href);
    window.location.assign(`${AUTH_UI_URL}?redirect=${redirect}`);
  }
  return new Promise(() => undefined);
}

function rateLimit(response: Response): RateLimitError {
  const retryHeader = response.headers.get("Retry-After");
  const retryAfter = retryHeader ? Number(retryHeader) : null;
  const message = "Too many requests — please wait a few seconds before retrying";
  pushToast("warning", message);
  return new RateLimitError(message, Number.isFinite(retryAfter) ? retryAfter : null);
}

function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return encoded[1];
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1]?.trim() || null;
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(" ");
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}

function messagesFromBody(body: unknown): string[] {
  if (!body || typeof body !== "object") return ["Request failed"];
  const message = (body as { message?: unknown }).message;
  if (Array.isArray(message)) return message.map((item) => String(item));
  if (typeof message === "string" && message.trim()) return [message];
  return ["Request failed"];
}

function codeFromBody(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const code = (body as { code?: unknown }).code;
  return typeof code === "string" && code.trim() ? code : undefined;
}

function apiError(status: number, body: unknown): ApiError {
  const messages = messagesFromBody(body);
  const code = codeFromBody(body);
  if (status === 402 && code === "SUBSCRIPTION_REQUIRED") emitSubscriptionRequired(messages.join(" "));
  return new ApiError(status, messages, code);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 401) return redirectToAuth();

  if (response.status === 429) throw rateLimit(response);

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const body = text ? (JSON.parse(text) as unknown) : null;
  if (!response.ok) {
    throw apiError(response.status, body);
  }
  return body as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return api<T>(path);
}

export function apiSend<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  return api<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export async function apiBlob(path: string): Promise<Blob | null> {
  const response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (response.status === 401) return redirectToAuth();
  if (response.status === 429) throw rateLimit(response);
  if (response.status === 404) return null;
  if (!response.ok) {
    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        body = null;
      }
    }
    throw apiError(response.status, body);
  }
  return response.blob();
}

export async function apiDownload(path: string, fallbackName: string): Promise<string> {
  const response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (response.status === 401) return redirectToAuth();
  if (response.status === 429) throw rateLimit(response);
  if (!response.ok) {
    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        body = null;
      }
    }
    throw apiError(response.status, body);
  }
  const blob = await response.blob();
  const name = filenameFromDisposition(response.headers.get("Content-Disposition")) ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}
