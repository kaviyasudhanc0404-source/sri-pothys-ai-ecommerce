import { safeStorage } from "@/lib/storage";

const PRODUCTION_API = "https://sri-pothys-ai-ecommerce.onrender.com/api";
const DEVELOPMENT_API = "http://localhost:5000/api";

/** Accepts VITE_API_URL with or without a trailing slash or the /api suffix. */
const resolveApiBase = () => {
  const configured = String(import.meta.env.VITE_API_URL || "").trim();
  let base = (configured || (import.meta.env.PROD ? PRODUCTION_API : DEVELOPMENT_API)).replace(/\/+$/, "");
  if (!/\/api$/i.test(base)) base = `${base}/api`;
  return base;
};

export const API_BASE_URL = resolveApiBase();

/* -------------------------------------------------------------------------- */
/*  Server status — the free Render plan sleeps, and waking it takes ~50s.     */
/* -------------------------------------------------------------------------- */
export type ServerStatus = "online" | "waking" | "offline";

let serverStatus: ServerStatus = "online";
const listeners = new Set<() => void>();
let slowRequests = 0;

const setServerStatus = (next: ServerStatus) => {
  if (next === serverStatus) return;
  serverStatus = next;
  listeners.forEach((listener) => listener());
};

export const serverStatusStore = {
  get: () => serverStatus,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
};

const REQUEST_TIMEOUT_MS = 75000;
const SLOW_AFTER_MS = 4000;
const RETRY_DELAYS_MS = [2000, 4000, 8000, 15000];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * JSON request with timeouts and cold-start handling:
 * - 503 "starting up" is retried for every method (the server did no work).
 * - Network errors / 502 / 504 are retried only for GET, which is safe to repeat.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, token, signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;

  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let markedSlow = false;
    const slowTimer = setTimeout(() => {
      markedSlow = true;
      slowRequests += 1;
      setServerStatus("waking");
    }, SLOW_AFTER_MS);

    let response: Response | null = null;
    let networkError = false;

    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      networkError = true;
    } finally {
      clearTimeout(timeout);
      clearTimeout(slowTimer);
      signal?.removeEventListener("abort", abortFromCaller);
      if (markedSlow) slowRequests = Math.max(0, slowRequests - 1);
    }

    const status = response?.status ?? 0;
    const retryable = status === 503 || (method === "GET" && (networkError || status === 502 || status === 504));

    if (retryable && attempt < RETRY_DELAYS_MS.length) {
      setServerStatus("waking");
      await sleep(RETRY_DELAYS_MS[attempt]);
      continue;
    }

    if (networkError || !response) {
      setServerStatus("offline");
      throw new ApiError("We couldn't reach the store server. Please check your connection and try again.", 0);
    }

    if (slowRequests === 0) setServerStatus(status >= 502 ? "offline" : "online");

    const payload = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
      const message = payload?.error || payload?.message || `Request failed (${response.status})`;
      if (response.status === 401 && token) {
        safeStorage.remove("authToken");
        safeStorage.remove("authUser");
        window.dispatchEvent(new Event("auth:logout"));
      }
      throw new ApiError(message, response.status);
    }

    return payload as T;
  }
}

/** Fire-and-forget ping so a sleeping server starts waking while the page renders. */
export const warmUpServer = () => {
  apiRequest("/health", { timeoutMs: 70000 }).catch(() => undefined);
};
