"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SignOutButton } from "@/modules/auth/components/auth-forms";
import { accountNavigation } from "./navigation";
import { cn } from "@/lib/utils";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar";

function subscribeConnection(callback: () => void) {
  window.addEventListener("online", callback); window.addEventListener("offline", callback);
  return () => { window.removeEventListener("online", callback); window.removeEventListener("offline", callback); };
}

export function AppShell({ role, name, children }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode }) {
  return <SidebarProvider className="block"><AppShellContent role={role} name={name}>{children}</AppShellContent></SidebarProvider>;
}

function AppShellContent({ role, name, children }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const navigation = accountNavigation(role);
  const current = [...navigation].reverse().find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  const home = navigation[0].href;
  const [mobileOpen, setMobileOpen] = useState(false);
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine, () => true);
  const roleLabel = role === "ADMIN" ? "Administrator" : "Student";

  function links(close?: () => void) {
    return navigation.map(({ href, label, icon: Icon }) => {
      const active = current?.href === href;
      return <Link key={href} href={href} prefetch="prefetch" aria-current={active ? "page" : undefined} onClick={close} title={label}
        className={cn("flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", active ? "bg-secondary text-secondary-foreground" : "text-muted-foreground")}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
      </Link>;
    });
  }
  return <div className="flex min-h-dvh w-full bg-background" data-slot="app-shell">
    <a href="#main-content" className="sr-only z-[var(--z-overlay)] rounded-control bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
    <Sidebar collapsible="none" className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-sidebar px-5 py-6 lg:flex">
      <SidebarHeader><Link href={home} prefetch="prefetch" className="text-base font-semibold tracking-tight">NSCT Practice Portal</Link><p className="pt-2 text-xs text-muted-foreground">{roleLabel} workspace</p></SidebarHeader>
      <SidebarContent><nav aria-label="Workspace navigation" className="mt-6 space-y-1">{links()}</nav></SidebarContent>
      <SidebarFooter className="space-y-3 border-t pt-5"><p className="break-words text-sm font-medium">{name || "Your account"}</p><SignOutButton /></SidebarFooter>
    </Sidebar>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex min-h-18 max-w-content items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger render={<Button type="button" variant="outline" size="icon" aria-label="Open navigation" />}><Menu aria-hidden="true" /></SheetTrigger>
                <SheetContent side="left" className="max-w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-r-sheet pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <SheetHeader className="pr-12"><SheetTitle>{roleLabel} workspace</SheetTitle><SheetDescription>NSCT Practice Portal</SheetDescription></SheetHeader>
                  <nav aria-label="Mobile workspace navigation" className="space-y-1 px-4">{links(() => setMobileOpen(false))}</nav>
                  <div className="mt-auto border-t p-4"><p className="mb-2 break-words text-sm font-medium">{name || "Your account"}</p><SignOutButton /></div>
                </SheetContent>
              </Sheet>
            </div>
            <nav aria-label="Breadcrumb" className="min-w-0 text-sm">
              <ol className="flex min-w-0 items-center gap-2"><li className="hidden sm:block"><Link href={home} prefetch="prefetch" className="text-muted-foreground hover:text-foreground">{roleLabel}</Link></li><li aria-hidden="true" className="hidden sm:block"><ChevronRight className="size-3 text-muted-foreground" /></li><li aria-current="page" className="truncate font-medium">{current?.label || "Workspace"}</li></ol>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2"><ThemeToggle /><div className="lg:hidden"><SignOutButton /></div></div>
        </div>
        {!online && <div role="status" className="flex items-center justify-center gap-2 border-t bg-warning-surface px-5 py-2 text-sm text-warning"><WifiOff aria-hidden="true" className="size-4" />You are offline. Unsaved changes may need to be retried.</div>}
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 max-w-content space-y-8 px-5 py-8 outline-none sm:px-8 sm:py-10">{children}</main>
    </div>
  </div>;
}

