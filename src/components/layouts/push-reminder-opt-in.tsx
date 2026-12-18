"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";

const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || "";
const DISMISS_KEY = "nsct-push-opt-in-dismissed-until";
const OPEN_EVENT = "nsct-open-push-reminder-controls";

export function openPushReminderControls() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_EVENT));
}

function decodeKey(value: string) {
  const padded = value + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function matchesPublicKey(subscription: PushSubscription) {
  const existingKey = subscription.options.applicationServerKey;
  if (!existingKey) return false;
  const actual = new Uint8Array(existingKey);
  const expected = decodeKey(publicKey);
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index]);
}

async function saveSubscription(subscription: PushSubscription, enableNotice = false) {
  const details = subscription.toJSON();
  const response = await fetch("/api/v1/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: details.endpoint,
      keys: details.keys,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      enableNotice,
    }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(result?.error?.message || "We couldn't save this device's reminder settings. Please try again.");
  }
  const result = await response.json().catch(() => null) as { data?: { noticeDelivered?: boolean; message?: string } } | null;
  return { noticeDelivered: result?.data?.noticeDelivered ?? false, message: result?.data?.message || "" };
}

export function PushReminderOptIn() {
  const [visible, setVisible] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [permission, setPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    const openControls = () => { setMessage(""); setVisible(true); };
    window.addEventListener(OPEN_EVENT, openControls);
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      return () => window.removeEventListener(OPEN_EVENT, openControls);
    }
    setPermission(Notification.permission);
    let cancelled = false;
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const existing = await registration.pushManager.getSubscription();
        if (cancelled) return;
        if (existing && Notification.permission === "granted" && matchesPublicKey(existing)) {
          await saveSubscription(existing);
          setSubscribed(true);
          return;
        }
        const dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || 0);
        setVisible(Notification.permission === "denied" || Date.now() >= dismissedUntil);
      } catch {
        if (!cancelled) setVisible(true);
      }
    })();
    return () => { cancelled = true; window.removeEventListener(OPEN_EVENT, openControls); };
  }, []);

  async function enable() {
    setPending(true);
    setMessage("");
    try {
      const granted = Notification.permission === "granted" || await Notification.requestPermission() === "granted";
      setPermission(Notification.permission);
      if (!granted) {
        setMessage(Notification.permission === "denied" ? "Notifications are blocked in this browser's settings." : "No problem. You can turn reminders on later.");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !matchesPublicKey(subscription)) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) });
      const result = await saveSubscription(subscription, true);
      setSubscribed(true);
      setMessage(result.message);
      setVisible(!result.noticeDelivered);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Push reminders are unavailable on this device.");
    } finally {
      setPending(false);
    }
  }

  async function disable() {
    setPending(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        const response = await fetch("/api/v1/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) setMessage("Reminders are off on this device. The saved server entry will be cleaned up automatically.");
      }
      setSubscribed(false);
      setVisible(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not turn off reminders. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000)); } catch { /* Dismiss for this view. */ }
    setVisible(false);
  }

  if (!publicKey || !visible) return null;
  return <aside aria-label="Daily notification reminder" className="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md overflow-hidden rounded-2xl border border-primary/15 bg-card/95 p-4 shadow-[0_18px_60px_rgba(0,0,0,0.18)] backdrop-blur-xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:p-5">
    <div className="flex items-start gap-3"><Image src="/pwa-icon-192.png" alt="NSCT Prep Portal" width={44} height={44} className="size-11 shrink-0 rounded-xl" /><div className="min-w-0 flex-1"><p className="font-semibold">{subscribed ? "Daily reminders are on" : "A gentle nudge, once a day"}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{subscribed ? "We’ll send you a notification each day to help you keep your NSCT preparation moving." : permission === "denied" ? "Notifications are blocked. Enable them for this site in your browser settings." : permission === "granted" ? "Permission is already on. Finish setting up reminders for this device." : "Get a daily study reminder on this device, even when you’re signed out."}</p></div><Button type="button" variant="ghost" size="icon" aria-label="Close reminder settings" onClick={() => setVisible(false)}><X className="size-4" aria-hidden="true" /></Button></div>
    {message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}
    <div className="mt-4 flex items-center justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><BellRing className="size-3.5" aria-hidden="true" />Daily study reminder</span>{subscribed ? <AsyncButton type="button" size="sm" variant="outline" pending={pending} pendingLabel="Turning off..." onClick={disable}>Turn off</AsyncButton> : permission === "denied" ? <Button type="button" size="sm" variant="outline" onClick={() => setVisible(false)}>Got it</Button> : <AsyncButton type="button" size="sm" pending={pending} pendingLabel="Enabling..." onClick={enable}>{permission === "granted" ? "Finish setup" : "Turn on reminders"}</AsyncButton>}</div>
  </aside>;
}

export function PushReminderSettingsButton() {
  return <Button type="button" onClick={openPushReminderControls}><BellRing aria-hidden="true" />Manage reminders</Button>;
}
