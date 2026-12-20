"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { registerPortalServiceWorker, readyPortalServiceWorker, reminderSupportIssue, requestReminderPermission } from "@/lib/pwa-client";

const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || "";
const OPEN_EVENT = "nsct-open-push-reminder-controls";
const DISMISS_KEY = "nsct-push-opt-in-dismissed-until";
let dismissUntil = 0;
function deferPrompt() {
  dismissUntil = Date.now() + 7 * 24 * 60 * 60 * 1000;
  try { localStorage.setItem(DISMISS_KEY, String(dismissUntil)); } catch { /* Session fallback. */ }
}
function promptDismissed() {
  try { return Date.now() < Math.max(dismissUntil, Number(localStorage.getItem(DISMISS_KEY) || 0)); }
  catch { return Date.now() < dismissUntil; }
}

function supportIssue() {
  return reminderSupportIssue({
    configured: Boolean(publicKey), secure: window.isSecureContext,
    ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    notifications: "Notification" in window, push: "PushManager" in window, serviceWorker: "serviceWorker" in navigator,
  });
}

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
  const [unavailable, setUnavailable] = useState("");

  useEffect(() => {
    const openControls = () => {
      setMessage(""); setUnavailable(supportIssue());
      if ("Notification" in window) setPermission(Notification.permission);
      setVisible(true);
    };
    window.addEventListener(OPEN_EVENT, openControls);
    if (supportIssue()) {
      return () => window.removeEventListener(OPEN_EVENT, openControls);
    }
    let cancelled = false;
    void (async () => {
      try {
        const registration = await registerPortalServiceWorker();
        const existing = await registration.pushManager.getSubscription();
        if (cancelled) return;
        setPermission(Notification.permission);
        if (existing && Notification.permission === "granted" && matchesPublicKey(existing)) {
          await saveSubscription(existing);
          if (cancelled) return;
          setSubscribed(true);
          return;
        }
        setVisible(Notification.permission !== "denied" && !promptDismissed());
      } catch {
        if (!cancelled) {
          setMessage("Reminder setup could not finish. Use Manage reminders to retry.");
        }
      }
    })();
    return () => { cancelled = true; window.removeEventListener(OPEN_EVENT, openControls); };
  }, []);

  async function enable() {
    setPending(true);
    setMessage("");
    try {
      const issue = supportIssue();
      if (issue) { setUnavailable(issue); return; }
      const resultPermission = await requestReminderPermission(Notification);
      setPermission(resultPermission);
      if (resultPermission !== "granted") {
        deferPrompt();
        setMessage(resultPermission === "denied" ? "Notifications are blocked. Allow them in your browser's site settings, then reopen Manage reminders." : "Permission was not granted. If no browser prompt appeared, check the site's notification settings. You can try again from Manage reminders.");
        return;
      }
      const registration = await readyPortalServiceWorker();
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !matchesPublicKey(subscription)) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) });
      const result = await saveSubscription(subscription, true);
      setSubscribed(true);
      setMessage(result.message);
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
      const registration = await readyPortalServiceWorker();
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
      deferPrompt();
      setVisible(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not turn off reminders. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function dismiss() {
    deferPrompt();
    setVisible(false);
  }

  if (!visible) return null;
  const title = unavailable ? "Reminder setup unavailable" : permission === "denied" ? "Notifications are blocked" : subscribed ? "Daily reminders are on" : "Reminder settings";
  return <aside aria-label="Daily notification reminder" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-h-[min(45dvh,20rem)] max-w-md overflow-y-auto rounded-control shadow-popup sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:right-5 sm:left-auto sm:w-[min(28rem,calc(100vw-2.5rem))]">
    <Notice tone={unavailable || permission === "denied" ? "warning" : "reminder"} title={title} onDismiss={dismiss} dismissLabel="Close reminder settings"
      action={unavailable ? <Button type="button" size="sm" variant="outline" onClick={dismiss}>Close</Button> : subscribed ? <AsyncButton type="button" size="sm" className="min-h-9" variant="outline" pending={pending} pendingLabel="Turning off..." onClick={disable}>Turn off</AsyncButton> : permission === "denied" ? <Button type="button" size="sm" className="min-h-9" variant="outline" onClick={dismiss}>Close</Button> : <AsyncButton type="button" size="sm" className="min-h-9" pending={pending} pendingLabel="Enabling..." onClick={enable}>{permission === "granted" ? "Finish setup" : "Turn on reminders"}</AsyncButton>}>
      <p>{unavailable || (subscribed ? "One study reminder a day on this device." : permission === "denied" ? "Your browser has blocked notification permission. Open this site's settings in your browser, change Notifications to Allow, then return to Manage reminders. Closing this message does not grant permission." : permission === "granted" ? "Permission is on. Finish setup for this device." : "A daily nudge on this device, even when signed out.")}</p>
      {message && <p role="status" className="mt-2">{message}</p>}
    </Notice>
  </aside>;
}

export function PushReminderSettingsButton() {
  return <Button type="button" onClick={openPushReminderControls}><BellRing aria-hidden="true" />Manage reminders</Button>;
}
