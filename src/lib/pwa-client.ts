export const PORTAL_SERVICE_WORKER_URL = "/sw.js?v=2";
const registrations = new WeakMap<ServiceWorkerContainer, Promise<ServiceWorkerRegistration>>();

// All consumers share one URL and one registration, including concurrent mounts.
export function registerPortalServiceWorker(container = navigator.serviceWorker) {
  let pending = registrations.get(container);
  if (!pending) {
    pending = container.register(PORTAL_SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => { registrations.delete(container); throw error; });
    registrations.set(container, pending);
  }
  return pending;
}

export async function readyPortalServiceWorker() {
  const registration = await registerPortalServiceWorker();
  if (registration.active?.state === "activated") return registration;
  return new Promise<ServiceWorkerRegistration>((resolve, reject) => {
    const workers = new Set<ServiceWorker>();
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Reminder setup is taking too long. Reload the app and try again."));
    }, 12_000);
    function cleanup() {
      window.clearTimeout(timer);
      registration.removeEventListener("updatefound", check);
      for (const worker of workers) worker.removeEventListener("statechange", check);
    }
    function check() {
      if (registration.active?.state === "activated") {
        cleanup(); resolve(registration); return;
      }
      for (const worker of [registration.installing, registration.waiting, registration.active]) {
        if (worker && !workers.has(worker)) {
          workers.add(worker);
          worker.addEventListener("statechange", check);
        }
      }
    }
    registration.addEventListener("updatefound", check);
    check();
  });
}

export function reminderSupportIssue(support: {
  configured: boolean; secure: boolean; ios: boolean; standalone: boolean;
  notifications: boolean; push: boolean; serviceWorker: boolean;
}) {
  if (!support.configured) return "Daily reminders are not configured for this deployment yet.";
  if (!support.secure) return "Open the HTTPS version of NSCT Prep to enable notifications.";
  if (support.ios && !support.standalone) return "On iPhone or iPad, use Share → Add to Home Screen, then open NSCT Prep from its icon to enable reminders.";
  if (!support.notifications || !support.push || !support.serviceWorker) return "This browser cannot enable push reminders. Open NSCT Prep in a browser that supports notifications.";
  return "";
}

export function requestReminderPermission(api: Pick<typeof Notification, "permission" | "requestPermission">) {
  // Invoke in the click handler, before any registration/network await.
  // A denied permission can only be changed in browser/device settings.
  return api.permission === "default" ? api.requestPermission() : Promise.resolve(api.permission);
}
