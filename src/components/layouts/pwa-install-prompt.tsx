"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type PwaInstallContextValue = { installed: boolean; dismissed: boolean; canPrompt: boolean; isIOS: boolean; install: () => Promise<boolean>; dismiss: () => void };
const NOTICE_KEY = "nsct-pwa-install-notice-dismissed-v1";
const NOTICE_EVENT = "nsct-pwa-install-notice-change";
const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);
let dismissedThisSession = false;

function subscribeDismissal(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(NOTICE_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(NOTICE_EVENT, callback); };
}
function getDismissed() {
  try { return localStorage.getItem(NOTICE_KEY) === "yes" || dismissedThisSession; }
  catch { return dismissedThisSession; }
}
function subscribeIOS(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}
function getIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const dismissed = useSyncExternalStore(subscribeDismissal, getDismissed, () => false);
  const isIOS = useSyncExternalStore(subscribeIOS, getIOS, () => false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const syncInstalled = () => setInstalled(standalone.matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)));
    const captureInstall = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallPromptEvent); };
    const markInstalled = () => { setInstalled(true); setInstallEvent(null); };
    syncInstalled();
    standalone.addEventListener("change", syncInstalled);
    window.addEventListener("beforeinstallprompt", captureInstall);
    window.addEventListener("appinstalled", markInstalled);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    return () => {
      standalone.removeEventListener("change", syncInstalled);
      window.removeEventListener("beforeinstallprompt", captureInstall);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) return false;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    if (choice.outcome === "accepted") setInstalled(true);
    return choice.outcome === "accepted";
  }
  function dismiss() {
    dismissedThisSession = true;
    try { localStorage.setItem(NOTICE_KEY, "yes"); } catch { /* Keep dismissal available for this session. */ }
    window.dispatchEvent(new Event(NOTICE_EVENT));
  }

  return <PwaInstallContext.Provider value={{ installed, dismissed, canPrompt: Boolean(installEvent), isIOS, install, dismiss }}>{children}</PwaInstallContext.Provider>;
}

function usePwaInstall() {
  const value = useContext(PwaInstallContext);
  if (!value) throw new Error("PWA install controls must be inside PwaInstallProvider");
  return value;
}
function InstallHelp({ isIOS }: { isIOS: boolean }) {
  return <p className="text-sm text-muted-foreground">{isIOS ? <>In Safari, tap <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</> : <>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>}</p>;
}

export function PwaInstallNotice() {
  const { installed, dismissed, canPrompt, isIOS, install, dismiss } = usePwaInstall();
  const [showHelp, setShowHelp] = useState(false);
  if (installed || dismissed) return null;
  return <section aria-label="Install the portal app" className="flex flex-col gap-4 rounded-surface border border-primary/15 bg-primary/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
    <div className="flex min-w-0 items-center gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Download className="size-5" aria-hidden="true" /></span><div><h2 className="font-semibold">Get the NSCT Prep Portal app</h2><p className="text-sm text-muted-foreground">Add it to your device for quick access.</p></div></div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:justify-end">
      <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"><Checkbox checked={dismissed} onCheckedChange={(checked) => { if (checked) dismiss(); }} />Don’t show this again</label>
      <Button type="button" onClick={async () => { if (!canPrompt || !(await install())) setShowHelp(true); }}><Download aria-hidden="true" />Install app</Button>
    </div>
    {showHelp && <div className="basis-full sm:pl-14"><InstallHelp isIOS={isIOS} /></div>}
  </section>;
}

export function PwaInstallSettings() {
  const { installed, canPrompt, isIOS, install } = usePwaInstall();
  const [showHelp, setShowHelp] = useState(false);
  return <section aria-labelledby="install-app-title" className="max-w-reading space-y-4 rounded-surface border bg-card p-6 shadow-subtle sm:p-8">
    <div className="flex items-start gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Download className="size-5" aria-hidden="true" /></span><div><h2 id="install-app-title" className="font-semibold">Install the app</h2><p className="mt-1 text-sm text-muted-foreground">Add NSCT Prep Portal to your device for quicker access.</p></div></div>
    {installed ? <p role="status" className="text-sm text-muted-foreground">The app is already installed on this device.</p> : <Button type="button" onClick={async () => { if (!canPrompt || !(await install())) setShowHelp(true); }}><Download aria-hidden="true" />Install app</Button>}
    {showHelp && !installed && <InstallHelp isIOS={isIOS} />}
  </section>;
}
