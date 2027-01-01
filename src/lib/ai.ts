// Shared client for the task-routed Tinker AI API at https://ai.tinkermc.com.
// Both command generation and theme generation go through the same endpoint.
export const AI_API_URL =
  (import.meta.env.VITE_AI_URL as string | undefined) ?? "https://ai.tinkermc.com";

export type AiFetch = (input: string, init?: RequestInit) => Promise<Response>;

export class AiApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "AiApiError";
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readError(response: Response): Promise<AiApiError> {
  let code: string | undefined;
  let message = "";
  const text = await response.text().catch(() => "");
  if (text) {
    try {
      const body: unknown = JSON.parse(text);
      if (isRecord(body)) {
        if (typeof body.error === "string") code = body.error;
        if (typeof body.message === "string") message = body.message;
        if (!message && typeof body.error === "string") message = body.error;
      }
    } catch {
      message = text.slice(0, 200);
    }
  }
  if (!message) message = response.statusText || `Request failed (${response.status}).`;
  return new AiApiError(message, response.status, code);
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * POST a task to the AI API and return the response `result`.
 * Retries once on 429 (after Retry-After) and on 500 internal_error / 502.
 */
export async function postAiTask<T>(
  body: Record<string, unknown>,
  fetchImpl: AiFetch = fetch,
): Promise<T> {
  const send = () =>
    fetchImpl(AI_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  let response = await send();

  if (response.status === 429) {
    const delay = parseRetryAfter(response.headers.get("retry-after")) ?? 60_000;
    await sleep(delay);
    response = await send();
  } else if (response.status === 500 || response.status === 502) {
    const error = await readError(response);
    if (error.code === "server_misconfigured") throw error;
    await sleep(1000);
    response = await send();
  }

  if (!response.ok) throw await readError(response);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AiApiError("The AI service returned an unreadable response.", response.status);
  }
  if (!isRecord(payload) || !("result" in payload)) {
    throw new AiApiError('The AI service response was missing "result".', response.status);
  }
  return payload.result as T;
}
