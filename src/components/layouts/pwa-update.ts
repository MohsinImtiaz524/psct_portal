// Worker identity/state, rather than scriptURL, determines whether an update
// is waiting: browsers can install new script contents at the same URL.
export function observePwaUpdates(
  container: ServiceWorkerContainer,
  registration: ServiceWorkerRegistration,
  onWaiting: (worker: ServiceWorker | null) => void,
  reload: () => void,
) {
  let waiting: ServiceWorker | null = null;
  let requested: ServiceWorker | null = null;
  let reloaded = false;
  const watched = new Map<ServiceWorker, () => void>();

  function sync() {
    const worker = registration.waiting;
    waiting = container.controller && worker?.state === "installed" ? worker : null;
    onWaiting(waiting === requested ? null : waiting);
  }

  function watch(worker: ServiceWorker | null) {
    if (!worker || watched.has(worker)) return;
    const changed = () => {
      sync();
      if (worker === requested && worker.state === "redundant") requested = null;
    };
    watched.set(worker, changed);
    worker.addEventListener("statechange", changed);
  }

  function updateFound() {
    watch(registration.installing);
    watch(registration.waiting);
    sync();
  }

  function controllerChanged() {
    sync();
    // Other tabs may activate an update. Clear their stale banner too, but
    // never reload this tab's assessment or draft without a local request.
    if (!requested || container.controller !== requested || reloaded) return;
    reloaded = true;
    reload();
  }

  container.addEventListener("controllerchange", controllerChanged);
  registration.addEventListener("updatefound", updateFound);
  updateFound();

  return {
    apply() {
      sync();
      if (!waiting || requested) return;
      requested = waiting;
      onWaiting(null);
      try {
        requested.postMessage({ type: "SKIP_WAITING" });
      } catch {
        requested = null;
        sync();
      }
    },
    dispose() {
      container.removeEventListener("controllerchange", controllerChanged);
      registration.removeEventListener("updatefound", updateFound);
      for (const [worker, changed] of watched) worker.removeEventListener("statechange", changed);
    },
  };
}
