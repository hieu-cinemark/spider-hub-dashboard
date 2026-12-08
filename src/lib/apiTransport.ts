import { API_BASE_URL } from "./constants";

export type ApiRequestOptions = RequestInit & { timeoutMs: number };

/*** Gửi yêu cầu tới cinemark-api và giữ nguyên tín hiệu hủy của nơi gọi. ***/
export function fetchCinemarkApi(path: string, apiKey: string, { timeoutMs, signal: callerSignal, ...init }: ApiRequestOptions): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = callerSignal ? AbortSignal.any([callerSignal, timeoutSignal]) : timeoutSignal;
  const headers = new Headers(init.headers);
  headers.set("X-API-Key", apiKey);
  return fetch(`${API_BASE_URL.replace(/\/+$/, "")}${path}`, {
    cache: "no-store",
    ...init,
    headers,
    signal,
  });
}
