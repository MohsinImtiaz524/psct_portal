"use client";
export class ApiError extends Error {
  constructor(message: string, public code: string, public fieldErrors?: Record<string, string[]>) { super(message); }
}
export async function apiRequest<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  let response: Response;
  try { response = await fetch(path, { method, credentials: "same-origin", cache: "no-store", headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new ApiError("Could not connect. Your input is still here. Check your connection and try again.", "NETWORK"); }
  let result;
  try { result = await response.json(); } catch { throw new ApiError("Service is temporarily unavailable. Try again shortly.", "UNAVAILABLE"); }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("nsct-session-expired"));
    throw new ApiError(result.error?.message || "Please try again.", result.error?.code || "UNAVAILABLE", result.error?.fieldErrors);
  }
  return result.data as T;
}
