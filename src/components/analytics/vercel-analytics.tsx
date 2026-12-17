"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

function prepareAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url, window.location.origin);
  const pathname = url.pathname;

  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/profile" || pathname === "/settings") {
    return null;
  }

  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return null;
  if (/^\/practice\/[^/]+\/?$/.test(pathname)) url.pathname = "/practice/[attemptId]";
  if (/^\/subjects\/[^/]+\/?$/.test(pathname)) url.pathname = "/subjects/[subjectId]";

  url.search = "";
  url.hash = "";
  return { ...event, url: url.toString() };
}

export function VercelAnalytics() {
  return <Analytics beforeSend={prepareAnalyticsEvent} />;
}
