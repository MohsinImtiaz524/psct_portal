"use client";
import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

export async function clearAccountCache(client: QueryClient, broadcast = false) {
  await client.cancelQueries(); client.clear();
  if (broadcast && typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("nsct-account"); channel.postMessage("signed-out"); channel.close();
  }
}
export function AuthCacheBoundary() {
  const client = useQueryClient();
  useEffect(() => {
    const reset = () => { void clearAccountCache(client); if (!["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/"].includes(location.pathname)) location.replace("/login"); };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("nsct-account");
    if (channel) channel.onmessage = (event) => { if (event.data === "signed-out") reset(); };
    window.addEventListener("nsct-session-expired", reset);
    return () => { channel?.close(); window.removeEventListener("nsct-session-expired", reset); };
  }, [client]);
  return null;
}
