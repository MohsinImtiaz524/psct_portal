"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, ChevronRight, Menu, Moon, Settings, Sun, UserRound, WifiOff } from "lucide-react";
import { useTheme } from "next-themes";
import { SignOutButton } from "@/modules/auth/components/auth-forms";
import { accountNavigation } from "./navigation";
import { cn } from "@/lib/utils";
import { Sidebar, SidebarContent, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar";
import { PwaInstallNotice, PwaInstallProvider } from "@/components/layouts/pwa-install-prompt";
import { MobileBottomNav } from "@/components/layouts/mobile-bottom-nav";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function subscribeConnection(callback: () => void) {
  window.addEventListener("online", callback); window.addEventListener("offline", callback);
  return () => { window.removeEventListener("online", callback); window.removeEventListener("offline", callback); };
}

function AccountMenu({ name, onNavigate }: { name: string | null; onNavigate?: () => void }) {
  const { resolvedTheme, setTheme } = useTheme();
  const themeReady = useSyncExternalStore(() => () => {}, () => true, () => false);
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) menuRef.current?.removeAttribute("open");
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") { menuRef.current?.removeAttribute("open"); menuRef.current?.querySelector("summary")?.focus(); }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeOnEscape); };
  }, []);
  return <details ref={menuRef} className="group relative">
    <summary aria-label="Open profile and settings menu" className="flex min-h-11 w-10 cursor-pointer list-none items-center justify-center gap-0 rounded-control px-0 py-1 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:w-full sm:justify-start sm:gap-3 sm:px-2 [&::-webkit-details-marker]:hidden">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="size-4" aria-hidden="true" /></span>
      <span className="hidden min-w-0 flex-1 truncate sm:block">{name || "Your account"}</span><ChevronDown className="hidden size-4 text-muted-foreground transition-transform group-open:rotate-180 sm:block" aria-hidden="true" />
    </summary>
    <div className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-lg border bg-popover p-2 text-popover-foreground shadow-md sm:right-auto sm:left-0 sm:w-full sm:min-w-56">
      <p className="px-2.5 py-2 text-xs font-medium text-muted-foreground">Account</p>
      <Link href="/profile" onClick={onNavigate} className="flex min-h-10 items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none hover:bg-accent focus-visible:bg-accent"><UserRound className="size-4" aria-hidden="true" />Profile</Link>
      <Link href="/settings" onClick={onNavigate} className="flex min-h-10 items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none hover:bg-accent focus-visible:bg-accent"><Settings className="size-4" aria-hidden="true" />Settings</Link>
      <button type="button" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent">{!themeReady ? <Sun className="size-4" aria-hidden="true" /> : resolvedTheme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}Switch to {!themeReady ? "light" : resolvedTheme === "dark" ? "light" : "dark"} theme</button>
      <div className="my-2 border-t" />
      <div className="rounded-md border border-destructive/20 bg-destructive/[0.06] px-2 text-destructive [&_button]:w-full [&_button]:justify-start [&_button]:px-0 [&_button]:text-destructive [&_button:hover]:bg-destructive/[0.06] [&_button:focus-visible]:ring-destructive/30"><SignOutButton /></div>
    </div>
  </details>;
}

function MobileNavigationMenu({ role, currentLabel }: { role: "STUDENT" | "ADMIN"; currentLabel: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const navigation = accountNavigation(role);

  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger render={<button type="button" aria-label={`Open navigation. Current page: ${currentLabel}`} aria-expanded={open}
      className="flex min-h-11 min-w-0 items-center gap-2 rounded-control px-2 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
      <Menu className="size-5 shrink-0" aria-hidden="true" />
      <span className="max-w-[45vw] truncate text-sm font-semibold">{currentLabel}</span>
    </button>} />
    <SheetContent side="left" className="w-[min(20rem,calc(100vw-2rem))] overflow-y-auto">
      <SheetHeader>
        <SheetTitle>NSCT Practice Portal</SheetTitle>
        <SheetDescription>{role === "ADMIN" ? "Administrator" : "Student"} workspace navigation</SheetDescription>
      </SheetHeader>
      <nav aria-label="Workspace navigation" className="space-y-1 px-4 pb-6">
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} prefetch="prefetch" aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
            className={`flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "bg-secondary text-secondary-foreground" : "text-foreground"}`}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
          </Link>;
        })}
        <Link href="/profile" aria-current={pathname === "/profile" ? "page" : undefined} onClick={() => setOpen(false)}
          className="flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <UserRound className="size-4 shrink-0" aria-hidden="true" />Profile
        </Link>
        <Link href="/settings" aria-current={pathname === "/settings" ? "page" : undefined} onClick={() => setOpen(false)}
          className="flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <Settings className="size-4 shrink-0" aria-hidden="true" />Settings
        </Link>
      </nav>
    </SheetContent>
  </Sheet>;
}

export function AppShell({ role, name, children }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode }) {
  return <PwaInstallProvider><SidebarProvider className="block"><AppShellContent role={role} name={name}>{children}</AppShellContent></SidebarProvider></PwaInstallProvider>;
}

function AppShellContent({ role, name, children }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const isPracticeRoute = pathname.startsWith("/practice/");
  const navigation = accountNavigation(role);
  const current = [...navigation].reverse().find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  const currentLabel = pathname === "/profile" ? "Profile" : pathname === "/settings" ? "Settings" : current?.label || "Workspace";
  const home = navigation[0].href;
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine, () => true);
  const roleLabel = role === "ADMIN" ? "Administrator" : "Student";
  const [mobileHeaderVisible, setMobileHeaderVisible] = useState(true);

  useEffect(() => {
    let previousY = window.scrollY;
    let frame = 0;
    function handleScroll() {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const currentY = Math.max(0, window.scrollY);
        if (Math.abs(currentY - previousY) >= 4) {
          setMobileHeaderVisible(currentY < 24 || currentY < previousY);
          previousY = currentY;
        }
      });
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  function links() {
    return navigation.map(({ href, label, icon: Icon }) => {
      const active = current?.href === href;
      return <Link key={href} href={href} prefetch="prefetch" aria-current={active ? "page" : undefined} title={label}
        className={cn("flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", active ? "bg-secondary text-secondary-foreground" : "text-muted-foreground")}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
      </Link>;
    });
  }
  return <div className="flex min-h-dvh w-full bg-transparent" data-slot="app-shell">
    <a href="#main-content" className="sr-only z-[var(--z-overlay)] rounded-control bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
    <Sidebar collapsible="none" className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-sidebar px-5 py-6 lg:flex">
      <SidebarHeader><Link href={home} prefetch="prefetch" className="text-base font-semibold tracking-tight">NSCT Practice Portal</Link><p className="pt-2 text-xs text-muted-foreground">{roleLabel} workspace</p></SidebarHeader>
      <SidebarContent><nav aria-label="Workspace navigation" className="mt-6 space-y-1">{links()}</nav></SidebarContent>
    </Sidebar>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 hidden border-b bg-background lg:block">
        <div className="mx-auto flex min-h-18 max-w-content items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <nav aria-label="Breadcrumb" className="min-w-0 text-sm">
              <ol className="flex min-w-0 items-center gap-2"><li className="hidden sm:block"><Link href={home} prefetch="prefetch" className="text-muted-foreground hover:text-foreground">{roleLabel}</Link></li><li aria-hidden="true" className="hidden sm:block"><ChevronRight className="size-3 text-muted-foreground" /></li><li aria-current="page" className="truncate font-medium">{currentLabel}</li></ol>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2"><div className="min-w-0 sm:min-w-44"><AccountMenu name={name} /></div></div>
        </div>
        {!online && <div role="status" className="flex items-center justify-center gap-2 border-t bg-warning-surface px-5 py-2 text-sm text-warning"><WifiOff aria-hidden="true" className="size-4" />You are offline. Unsaved changes may need to be retried.</div>}
      </header>
      <header className={`fixed inset-x-0 top-[env(safe-area-inset-top)] z-40 border-b border-border/80 bg-background shadow-subtle transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none lg:hidden ${mobileHeaderVisible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"}`}>
        <div className="flex min-h-14 items-center justify-between gap-2 px-3">
          <MobileNavigationMenu role={role} currentLabel={currentLabel} />
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" disabled aria-label="Notifications are not available yet" title="Notifications are not available yet"
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed">
              <Bell className="size-5" aria-hidden="true" />
            </button>
            <AccountMenu name={name} />
          </div>
        </div>
        {!online && <div role="status" className="flex items-center justify-center gap-2 border-t bg-warning-surface px-4 py-1.5 text-xs text-warning"><WifiOff aria-hidden="true" className="size-4 shrink-0" />You are offline. Unsaved changes may need to be retried.</div>}
      </header>
      <div aria-hidden="true" className={`lg:hidden ${online ? "h-[calc(3.5rem+env(safe-area-inset-top))]" : "h-[calc(5.25rem+env(safe-area-inset-top))]"}`} />
      {pathname === "/dashboard" && <div className="mx-auto w-full max-w-content px-5 pt-5 sm:px-8"><PwaInstallNotice /></div>}
      <main id="main-content" tabIndex={-1} className={cn("mx-auto min-w-0 max-w-content space-y-8 px-5 pt-6 outline-none sm:px-8 sm:pt-8 lg:pt-10", isPracticeRoute ? "pb-8 lg:pb-10" : "pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-10")}>
        {!online && <div role="status" className="flex items-center justify-center gap-2 rounded-control border border-warning/20 bg-warning-surface px-4 py-2 text-sm text-warning lg:hidden"><WifiOff aria-hidden="true" className="size-4 shrink-0" />You are offline. Unsaved changes may need to be retried.</div>}
        {children}
      </main>
    </div>
    {!isPracticeRoute && <MobileBottomNav role={role} />}
  </div>;
}

