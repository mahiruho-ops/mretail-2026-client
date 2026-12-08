import { pushToast } from "../lib/toast-bus";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/mretail/api";
const AUTH_UI_URL = import.meta.env.VITE_AUTH_UI_URL || "http://localhost:3000";

export class ApiError extends Error {
  status: number;
  messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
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

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 401) {
    if (!redirecting) {
      redirecting = true;
      const redirect = encodeURIComponent(window.location.href);
      window.location.assign(`${AUTH_UI_URL}?redirect=${redirect}`);
    }
    return new Promise<T>(() => undefined);
  }

  if (response.status === 429) {
    const retryHeader = response.headers.get("Retry-After");
    const retryAfter = retryHeader ? Number(retryHeader) : null;
    const message = "Too many requests — please wait a few seconds before retrying";
    pushToast("warning", message);
    throw new RateLimitError(message, Number.isFinite(retryAfter) ? retryAfter : null);
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const body = text ? (JSON.parse(text) as unknown) : null;
  if (!response.ok) {
    throw new ApiError(response.status, messagesFromBody(body));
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
