"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BellRing, ChevronDown, ChevronLeft, ChevronRight, LockKeyhole, Moon, Settings, Sun, UserRound, WifiOff, Plus, Sparkles } from "lucide-react";
import { useTheme } from "next-themes";
import { useQuery } from "@tanstack/react-query";
import { SignOutButton } from "@/modules/auth/components/auth-forms";
import { accountNavigation } from "./navigation";
import { cn } from "@/lib/utils";
import { Sidebar, SidebarContent, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar";
import { PwaInstallNotice, PwaInstallProvider, PwaUpdateButton } from "@/components/layouts/pwa-install-prompt";
import { MobileBottomNav } from "@/components/layouts/mobile-bottom-nav";
import { BrandLogo } from "@/components/brand-logo";
import { openPushReminderControls } from "@/components/layouts/push-reminder-opt-in";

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
      <button type="button" onClick={() => { menuRef.current?.removeAttribute("open"); openPushReminderControls(); }} className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"><BellRing className="size-4" aria-hidden="true" />Daily reminders</button>
      <button type="button" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent">{!themeReady ? <Sun className="size-4" aria-hidden="true" /> : resolvedTheme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}Switch to {!themeReady ? "light" : resolvedTheme === "dark" ? "light" : "dark"} theme</button>
      <div className="my-2 border-t" />
      <div className="rounded-md border border-destructive/20 bg-destructive/[0.06] px-2 text-destructive [&_button]:w-full [&_button]:justify-start [&_button]:px-0 [&_button]:text-destructive [&_button:hover]:bg-destructive/[0.06] [&_button:focus-visible]:ring-destructive/30"><SignOutButton /></div>
    </div>
  </details>;
}

function ArenaXpPill({ xp, mobile = false }: { xp: number; mobile?: boolean }) {
  return <Link href="/arena" aria-label={`${xp.toLocaleString()} Arena XP`} title="Open Learning Arena"
    className={cn("flex shrink-0 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 font-semibold text-primary outline-none transition-colors hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring", mobile ? "min-h-9 px-2.5 text-xs" : "min-h-10 px-3 text-sm")}>
    <Sparkles className={mobile ? "size-3.5" : "size-4"} aria-hidden="true" />
    <span>{xp.toLocaleString()} XP</span>
  </Link>;
}

function ProfileCompletionPill({ percent, mobile = false }: { percent: number; mobile?: boolean }) {
  if (percent >= 100) return null;
  return <Link href="/profile" aria-label={`Profile ${percent}% complete`} title="Complete your profile"
    className={cn("flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted/70 font-medium text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", mobile ? "min-h-9 px-2 text-[11px]" : "min-h-10 px-2.5 text-xs")}>
    <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />{percent}% profile
  </Link>;
}

function MobileProfileLink() {
  const pathname = usePathname();
  return <Link href="/profile" aria-label="Open profile" aria-current={pathname === "/profile" ? "page" : undefined} title="Profile"
    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary outline-none transition-colors hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring">
    <UserRound className="size-5" aria-hidden="true" />
  </Link>;
}

export function AppShell({ role, name, children, arenaEnabled = false }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode; arenaEnabled?: boolean }) {
  return <PwaInstallProvider><SidebarProvider className="block"><AppShellContent role={role} name={name} arenaEnabled={arenaEnabled}>{children}</AppShellContent></SidebarProvider></PwaInstallProvider>;
}

function AppShellContent({ role, name, children, arenaEnabled }: { role: "STUDENT" | "ADMIN"; name: string | null; children: ReactNode; arenaEnabled: boolean }) {
  const pathname = usePathname();
  const isPracticeRoute = pathname.startsWith("/practice/");
  const isChatRoute = pathname === "/chat";
  const navigation = accountNavigation(role, arenaEnabled);
  const current = [...navigation].reverse().find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  const currentLabel = isPracticeRoute ? "Practice session" : pathname === "/profile" ? "Profile" : pathname === "/settings" ? "Settings" : current?.label || "Workspace";
  const home = navigation[0].href;
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine, () => true);
  const roleLabel = role === "ADMIN" ? "Administrator" : "Student";
  const arenaQuery = useQuery<{ data?: { state?: { totalXp?: number } } }>({
    queryKey: ["arena-overview"],
    enabled: role === "STUDENT" && arenaEnabled,
    staleTime: 30_000,
    queryFn: async () => {
      const response = await fetch("/api/v1/arena/overview", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("Arena XP unavailable");
      return response.json() as Promise<{ data?: { state?: { totalXp?: number } } }>;
    },
  });
  const arenaXp = arenaQuery.data?.data?.state?.totalXp;
  const profileProgressQuery = useQuery<{ completionPercent: number }>({
    queryKey: ["profile-progress"],
    enabled: role === "STUDENT",
    staleTime: 30_000,
    queryFn: async () => {
      const response = await fetch("/api/v1/me/profile-progress", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("Profile progress unavailable");
      const body = await response.json() as { data: { completionPercent: number } };
      return body.data;
    },
  });
  const profilePercent = profileProgressQuery.data?.completionPercent;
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
      if (isChatRoute && href === "/chat") return <div key={href} className="flex items-center gap-1 rounded-control border border-foreground/15 bg-sidebar-accent text-sidebar-accent-foreground dark:border-primary/30"><Link href={href} aria-current="page" onClick={() => window.dispatchEvent(new Event("nsct-chat-new"))} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control px-3 py-2 text-sm font-semibold"><Icon className="size-4 shrink-0" aria-hidden="true" />{label}</Link><button type="button" aria-label="Start a new chat" title="New chat" onClick={() => window.dispatchEvent(new Event("nsct-chat-new"))} className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-sidebar-accent-foreground/80 hover:bg-background/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><Plus className="size-4" aria-hidden="true" /></button></div>;
      return <Link key={href} href={href} prefetch="prefetch" onClick={() => { if (href === "/chat") sessionStorage.setItem("nsct-ai-start-new", "1"); }} aria-current={active ? "page" : undefined} title={label}
        className={cn("flex min-h-11 items-center gap-3 rounded-control border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", active ? "border-foreground/15 bg-sidebar-accent font-semibold text-sidebar-accent-foreground dark:border-primary/30" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground")}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
      </Link>;
    });
  }
  return <div className={cn("flex min-h-dvh w-full bg-transparent", isChatRoute && "h-dvh min-h-0 overflow-hidden")} data-slot="app-shell" data-chat-route={isChatRoute ? "true" : undefined}>
    <a href="#main-content" className="sr-only z-[var(--z-overlay)] rounded-control bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
    {!isPracticeRoute && <Sidebar collapsible="none" className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r bg-sidebar px-5 py-6 lg:flex">
      <SidebarHeader><Link href={home} prefetch="prefetch" className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-sidebar-foreground"><BrandLogo size={26} showText={false} className="shrink-0" /><span>OpenMind</span></Link><p className="pt-1.5 text-xs font-medium text-muted-foreground">{roleLabel} workspace</p></SidebarHeader>
      <SidebarContent><nav aria-label="Workspace navigation" className="mt-6 space-y-1">{links()}<div className="flex min-h-11 items-center gap-3 rounded-control border border-border bg-muted/45 px-3 py-2 text-sm font-medium text-muted-foreground" aria-label="Mock Tests locked"><LockKeyhole className="size-4 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">Mock Tests</span><span className="rounded-full border border-border bg-background px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide">Soon</span></div></nav></SidebarContent>
    </Sidebar>}
    <div className={cn("min-w-0 flex-1", isChatRoute && "flex min-h-0 flex-col overflow-hidden")}>
      <header className="sticky top-0 z-20 hidden border-b border-border bg-card/90 lg:block">
        <div className="mx-auto flex min-h-18 max-w-content items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <nav aria-label="Breadcrumb" className="min-w-0 text-sm">
              <ol className="flex min-w-0 items-center gap-2"><li className="hidden sm:block"><Link href={home} prefetch="prefetch" className="text-muted-foreground hover:text-foreground">{roleLabel}</Link></li><li aria-hidden="true" className="hidden sm:block"><ChevronRight className="size-3 text-muted-foreground" /></li>{isPracticeRoute ? <><li><Link href="/subjects" prefetch="prefetch" className="text-muted-foreground hover:text-foreground">Subjects</Link></li><li aria-hidden="true"><ChevronRight className="size-3 text-muted-foreground" /></li><li aria-current="page" className="truncate font-medium">Practice session</li></> : <li aria-current="page" className="truncate font-medium">{currentLabel}</li>}</ol>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2"><PwaUpdateButton />{profilePercent !== undefined && <ProfileCompletionPill percent={profilePercent} />}{arenaXp !== undefined && <ArenaXpPill xp={arenaXp} />}<div className="min-w-0 sm:min-w-44"><AccountMenu name={name} /></div></div>
        </div>
        {!online && <div role="status" className="flex items-center justify-center gap-2 border-t bg-warning-surface px-5 py-2 text-sm text-warning"><WifiOff aria-hidden="true" className="size-4" />You are offline. Unsaved changes may need to be retried.</div>}
      </header>
      <header className={`fixed inset-x-0 top-[env(safe-area-inset-top)] z-40 border-b border-border/80 bg-background shadow-subtle transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none lg:hidden ${mobileHeaderVisible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"}`}>
        <div className="flex min-h-14 items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-center gap-1">
            {isPracticeRoute && <Link href="/subjects" aria-label="Back to subjects" className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><ChevronLeft className="size-5" aria-hidden="true" /></Link>}
            <p aria-current="page" className="min-w-0 truncate px-2 text-sm font-semibold">{currentLabel}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <PwaUpdateButton compact />
            <button type="button" disabled aria-label="Notifications are not available yet" title="Notifications are not available yet"
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed">
              <Bell className="size-5" aria-hidden="true" />
            </button>
            {profilePercent !== undefined && <ProfileCompletionPill percent={profilePercent} mobile />}{arenaXp !== undefined && <ArenaXpPill xp={arenaXp} mobile />}<MobileProfileLink />
          </div>
        </div>
        {!online && <div role="status" className="flex items-center justify-center gap-2 border-t bg-warning-surface px-4 py-1.5 text-xs text-warning"><WifiOff aria-hidden="true" className="size-4 shrink-0" />You are offline. Unsaved changes may need to be retried.</div>}
      </header>
      <div aria-hidden="true" className={`lg:hidden ${online ? "h-[calc(3.5rem+env(safe-area-inset-top))]" : "h-[calc(5.25rem+env(safe-area-inset-top))]"}`} />
      {pathname === "/dashboard" && <div className="mx-auto w-full max-w-content px-5 pt-5 sm:px-8"><PwaInstallNotice /></div>}
      <main id="main-content" tabIndex={-1} className={cn("mx-auto min-w-0 max-w-content space-y-8 outline-none", isChatRoute ? cn("mx-0 flex min-h-0 w-full max-w-none flex-col space-y-0 overflow-hidden p-0 lg:h-[calc(100dvh-4.5rem)]", online ? "h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]" : "h-[calc(100dvh-5.25rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]") : isPracticeRoute ? cn("px-4 py-4 sm:px-6 lg:max-w-[94rem]", online ? "[--practice-workspace-height:calc(100dvh-6.625rem)]" : "[--practice-workspace-height:calc(100dvh-9rem)]") : "px-5 pt-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-8 lg:pb-10", pathname === "/arena" && "max-w-[1480px]")}>
        {!online && <div role="status" className="flex items-center justify-center gap-2 rounded-control border border-warning/20 bg-warning-surface px-4 py-2 text-sm text-warning lg:hidden"><WifiOff aria-hidden="true" className="size-4 shrink-0" />You are offline. Unsaved changes may need to be retried.</div>}
        {children}
      </main>
    </div>
    {!isPracticeRoute && !isChatRoute && <MobileBottomNav role={role} arenaEnabled={arenaEnabled} />}
  </div>;
}

