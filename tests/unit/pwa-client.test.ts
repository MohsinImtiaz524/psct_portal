import { afterEach, describe, expect, it, vi } from "vitest";
import { PORTAL_SERVICE_WORKER_URL, registerPortalServiceWorker, readyPortalServiceWorker, reminderSupportIssue, requestReminderPermission } from "../../src/lib/pwa-client";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("shared PWA registration", () => {
  it("uses one registration for the install and reminder consumers across reload-style mounts", async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    const container = { register } as unknown as ServiceWorkerContainer;
    const [install, reminders] = await Promise.all([registerPortalServiceWorker(container), registerPortalServiceWorker(container)]);
    expect(install).toBe(reminders);
    await registerPortalServiceWorker(container);
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith(PORTAL_SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" });
  });

  it("allows registration retry after failure", async () => {
    const register = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
    const container = { register } as unknown as ServiceWorkerContainer;
    await expect(registerPortalServiceWorker(container)).rejects.toThrow("offline");
    await registerPortalServiceWorker(container);
    expect(register).toHaveBeenCalledTimes(2);
  });

  it("returns an already active worker without waiting for container.ready", async () => {
    const registration = { active: { state: "activated" } };
    vi.stubGlobal("navigator", { serviceWorker: { register: vi.fn().mockResolvedValue(registration) } });
    await expect(readyPortalServiceWorker()).resolves.toBe(registration);
  });

  it("reports stalled activation instead of leaving setup pending forever", async () => {
    vi.useFakeTimers();
    const registration = Object.assign(new EventTarget(), { active: null, installing: null, waiting: null });
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    vi.stubGlobal("navigator", { serviceWorker: { register: vi.fn().mockResolvedValue(registration) } });
    const result = expect(readyPortalServiceWorker()).rejects.toThrow("taking too long");
    await vi.advanceTimersByTimeAsync(12_000);
    await result;
  });
});

describe("reminder permission", () => {
  const supported = { configured: true, secure: true, ios: false, standalone: false, notifications: true, push: true, serviceWorker: true };
  it("explains iPhone Home Screen requirements before offering permission", () => {
    expect(reminderSupportIssue({ ...supported, ios: true })).toContain("Add to Home Screen");
    expect(reminderSupportIssue({ ...supported, ios: true, standalone: true })).toBe("");
  });
  it("explains unavailable APIs, insecure contexts, and missing configuration", () => {
    expect(reminderSupportIssue({ ...supported, notifications: false })).toContain("cannot enable");
    expect(reminderSupportIssue({ ...supported, secure: false })).toContain("HTTPS");
    expect(reminderSupportIssue({ ...supported, configured: false })).toContain("not configured");
  });
  it("requests permission synchronously during the click, without waiting for worker setup", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    const result = requestReminderPermission({ permission: "default", requestPermission });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    await expect(result).resolves.toBe("granted");
  });
  it.each(["denied", "granted"] as const)("does not ask again when permission is %s", async (permission) => {
    const requestPermission = vi.fn();
    await expect(requestReminderPermission({ permission, requestPermission })).resolves.toBe(permission);
    expect(requestPermission).not.toHaveBeenCalled();
  });
});
