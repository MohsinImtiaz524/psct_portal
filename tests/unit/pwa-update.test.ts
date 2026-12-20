import { describe, expect, it, vi } from "vitest";
import { observePwaUpdates } from "../../src/components/layouts/pwa-update";

class Worker extends EventTarget {
  state: ServiceWorkerState = "installed";
  scriptURL = "https://portal.test/sw.js?v=2";
  postMessage = vi.fn();
  change(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

function setup(firstInstall = false) {
  const active = new Worker();
  active.state = "activated";
  const worker = new Worker();
  const registration = Object.assign(new EventTarget(), {
    active: firstInstall ? null : active,
    installing: null as Worker | null,
    waiting: worker as Worker | null,
  });
  const container = Object.assign(new EventTarget(), { controller: firstInstall ? null : active });
  const onWaiting = vi.fn();
  const reload = vi.fn();
  const observer = observePwaUpdates(
    container as unknown as ServiceWorkerContainer,
    registration as unknown as ServiceWorkerRegistration,
    onWaiting, reload,
  );
  function activate() {
    registration.waiting = null;
    registration.active = worker;
    worker.change("activated");
    container.controller = worker;
    container.dispatchEvent(new Event("controllerchange"));
  }
  return { active, worker, registration, container, onWaiting, reload, observer, activate };
}

describe("PWA update lifecycle", () => {
  it("offers a waiting update even when its script URL matches the active worker", () => {
    const app = setup();
    expect(app.worker.scriptURL).toBe(app.active.scriptURL);
    expect(app.onWaiting).toHaveBeenLastCalledWith(app.worker);
    app.observer.dispose();
  });

  it("waits for actual activation, then reloads once after Update", () => {
    vi.useFakeTimers();
    try {
      const app = setup();
      app.observer.apply();
      expect(app.worker.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
      expect(app.onWaiting).toHaveBeenLastCalledWith(null);
      vi.advanceTimersByTime(10_000);
      expect(app.reload).not.toHaveBeenCalled();
      app.activate();
      app.container.dispatchEvent(new Event("controllerchange"));
      expect(app.reload).toHaveBeenCalledTimes(1);
      app.observer.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears a stale banner when another tab activates without reloading local work", () => {
    const app = setup();
    app.activate();
    expect(app.onWaiting).toHaveBeenLastCalledWith(null);
    expect(app.reload).not.toHaveBeenCalled();
    app.observer.dispose();
  });

  it("does not prompt on the first installation", () => {
    const app = setup(true);
    expect(app.onWaiting).toHaveBeenLastCalledWith(null);
    app.observer.apply();
    expect(app.worker.postMessage).not.toHaveBeenCalled();
    app.observer.dispose();
  });

  it("clears a worker that becomes redundant", () => {
    const app = setup();
    app.registration.waiting = null;
    app.worker.change("redundant");
    expect(app.onWaiting).toHaveBeenLastCalledWith(null);
    app.observer.apply();
    expect(app.worker.postMessage).not.toHaveBeenCalled();
    app.observer.dispose();
  });

  it("detects a new installation becoming ready after registration", () => {
    const app = setup();
    const next = new Worker();
    next.state = "installing";
    app.registration.waiting = null;
    app.registration.installing = next;
    app.registration.dispatchEvent(new Event("updatefound"));
    expect(app.onWaiting).toHaveBeenLastCalledWith(null);
    app.registration.waiting = next;
    next.change("installed");
    expect(app.onWaiting).toHaveBeenLastCalledWith(next);
    app.observer.dispose();
  });

  it("restores the update action if activation cannot be requested", () => {
    const app = setup();
    app.worker.postMessage.mockImplementationOnce(() => { throw new Error("unavailable"); });
    app.observer.apply();
    expect(app.onWaiting).toHaveBeenLastCalledWith(app.worker);
    expect(app.reload).not.toHaveBeenCalled();
    app.observer.dispose();
  });

  it("removes listeners when disposed", () => {
    const app = setup();
    app.observer.apply();
    app.observer.dispose();
    app.onWaiting.mockClear();
    app.activate();
    app.registration.dispatchEvent(new Event("updatefound"));
    expect(app.onWaiting).not.toHaveBeenCalled();
    expect(app.reload).not.toHaveBeenCalled();
  });
});
