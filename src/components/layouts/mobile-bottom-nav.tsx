"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  BookOpen,
  Ellipsis,
  GraduationCap,
  History,
  LayoutDashboard,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { SignOutButton } from "@/modules/auth/components/auth-forms";
import { accountNavigation, type NavigationItem } from "./navigation";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type Role = "STUDENT" | "ADMIN";
type MobileNavigationItem = NavigationItem & { shortLabel: string };

const mobilePrimaryNavigation: Record<Role, MobileNavigationItem[]> = {
  STUDENT: [
    { href: "/dashboard", label: "Overview", shortLabel: "Overview", icon: LayoutDashboard },
    { href: "/subjects", label: "Subjects", shortLabel: "Subjects", icon: BookOpen },
    { href: "/history", label: "History", shortLabel: "History", icon: History },
    { href: "/performance", label: "Performance", shortLabel: "Progress", icon: BarChart3 },
    { href: "/profile", label: "Profile", shortLabel: "Profile", icon: UserRound },
  ],
  ADMIN: [
    { href: "/admin", label: "Overview", shortLabel: "Overview", icon: ShieldCheck },
    { href: "/admin/programmes", label: "Programmes", shortLabel: "Program", icon: GraduationCap },
    { href: "/admin/subjects", label: "Subjects", shortLabel: "Subjects", icon: BookOpen },
    { href: "/admin/questions", label: "Question bank", shortLabel: "Questions", icon: BookOpen },
    { href: "/admin/reports", label: "Reports", shortLabel: "Reports", icon: BarChart3 },
  ],
};

const subscribeToNothing = () => () => {};
const SMALL_MOBILE_QUERY = "(max-width: 360px)";

function subscribeToSmallMobile(callback: () => void) {
  const mediaQuery = window.matchMedia(SMALL_MOBILE_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function isSmallMobile() {
  return window.matchMedia(SMALL_MOBILE_QUERY).matches;
}

function isRouteActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isPrimaryRouteActive(pathname: string, href: string, role: Role) {
  return isRouteActive(pathname, href) ||
    (role === "STUDENT" && href === "/subjects" && pathname.startsWith("/practice/"));
}

function SolidNavigationIcon({ href, icon: Icon }: { href: string; icon: LucideIcon }) {
  const className = "size-5 shrink-0";
  const cutout = "var(--secondary)";

  if (href === "/dashboard") return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></svg>;
  if (href === "/admin") return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path fill="currentColor" d="M12 2.4 20 5v6c0 5.1-3.2 8.5-8 10.6C7.2 19.5 4 16.1 4 11V5l8-2.6Z" /><path d="m8.2 11.8 2.4 2.4 5.3-5.3" fill="none" stroke={cutout} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>;
  if (["/subjects", "/admin/subjects", "/admin/imports"].includes(href)) return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path fill="currentColor" d="M3 5.5A2.5 2.5 0 0 1 5.5 3H10a2 2 0 0 1 2 2v15a3 3 0 0 0-3-3H5.5A2.5 2.5 0 0 0 3 19.5v-14Z" /><path fill="currentColor" d="M21 5.5A2.5 2.5 0 0 0 18.5 3H14a2 2 0 0 0-2 2v15a3 3 0 0 1 3-3h3.5a2.5 2.5 0 0 1 2.5 2.5v-14Z" /><path d="M12 5v14" fill="none" stroke={cutout} strokeWidth="1.5" /></svg>;
  if (href === "/history") return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" /><path d="M12 7v5l3.5 2" fill="none" stroke={cutout} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>;
  if (["/performance", "/admin/reports"].includes(href)) return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><rect x="4" y="12" width="4" height="8" rx="1" /><rect x="10" y="7" width="4" height="13" rx="1" /><rect x="16" y="3" width="4" height="17" rx="1" /></svg>;
  if (href === "/profile") return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0H4Z" /></svg>;
  if (href === "/settings") return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path fill="currentColor" d="M10.3 2h3.4l.7 3.1 1.3.7 2.9-1.2 1.7 2.9-2.2 2.2v1.5l2.2 2.2-1.7 2.9-2.9-1.2-1.3.7-.7 3.1h-3.4l-.7-3.1-1.3-.7-2.9 1.2-1.7-2.9 2.2-2.2v-1.5L3.7 7.5l1.7-2.9 2.9 1.2 1.3-.7L10.3 2Z" /><circle cx="12" cy="11.7" r="3" fill={cutout} /></svg>;
  if (["/admin/programmes", "/admin/universities"].includes(href)) return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="m2 8 10-5 10 5-10 5L2 8Z" /><path d="M6 10v5.2c3.6 3.2 8.4 3.2 12 0V10l-6 3-6-3Z" /><path d="M21 9v6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>;
  if (href === "/admin/questions") return <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" /><path d="M9.8 9a2.3 2.3 0 1 1 3.9 1.6c-1 .9-1.7 1.2-1.7 2.9" fill="none" stroke={cutout} strokeLinecap="round" strokeWidth="2" /><circle cx="12" cy="17" r="1" fill={cutout} /></svg>;
  if (href === "/more") return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>;
  return <Icon className={className} aria-hidden="true" />;
}

function NavigationGlyph({ href, icon: Icon, active }: { href: string; icon: LucideIcon; active: boolean }) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.16, ease: "easeOut" as const };

  return <span className="relative flex size-5 shrink-0 items-center justify-center">
    <AnimatePresence initial={false} mode="sync">
      <motion.span
        key={active ? "filled" : "outline"}
        initial={{ opacity: 0, scale: 0.72, y: 2 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.78, y: -2 }}
        transition={transition}
        className="absolute inset-0 flex items-center justify-center"
      >
        {active ? <SolidNavigationIcon href={href} icon={Icon} /> : <Icon className="size-5" aria-hidden="true" />}
      </motion.span>
    </AnimatePresence>
  </span>;
}

function ActivePillIndicator({ role }: { role: Role }) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : { type: "spring" as const, stiffness: 520, damping: 36 };
  return <motion.span layoutId={`mobile-nav-active-${role}`} transition={transition} className="absolute inset-0 z-0 rounded-full border border-primary/20 bg-secondary shadow-[inset_0_1px_0_rgb(255_255_255/0.4)]" />;
}

function MoreSheet({ role, pathname, secondaryLinks, isActive }: {
  role: Role;
  pathname: string;
  secondaryLinks: NavigationItem[];
  isActive: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const themeReady = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const moreSelected = open || isActive;

  function close() {
    setOpen(false);
  }

  function accountLink(href: string, label: string, Icon: LucideIcon) {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={close}
        className={cn(
          "flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          active ? "bg-secondary text-secondary-foreground" : "text-foreground",
        )}
      >
        <NavigationGlyph href={href} icon={Icon} active={active} />
        {label}
      </Link>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            aria-label="More navigation options"
            aria-current={isActive ? "page" : undefined}
            aria-expanded={open}
            className={cn(
              "relative isolate flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 text-[0.625rem] font-medium leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none active:scale-[0.97]",
              moreSelected ? "text-secondary-foreground"
                : "text-muted-foreground hover:bg-muted/70",
            )}
          />
        }
      >
        {moreSelected && <ActivePillIndicator role={role} />}
        <span className="relative z-10 flex flex-col items-center justify-center gap-1">
          <NavigationGlyph href="/more" icon={Ellipsis} active={moreSelected} />
          <span>More</span>
        </span>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[min(75dvh,38rem)] overflow-y-auto rounded-t-sheet pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="pr-14">
          <SheetTitle>More</SheetTitle>
          <SheetDescription>Other pages and account options.</SheetDescription>
        </SheetHeader>
        <nav aria-label="More navigation" className="space-y-1 px-4">
          {secondaryLinks.map(({ href, label, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={close}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active ? "bg-secondary text-secondary-foreground" : "text-foreground",
                )}
              >
                <NavigationGlyph href={href} icon={Icon} active={active} />
                {label}
              </Link>
            );
          })}
          {role === "ADMIN" && accountLink("/profile", "Profile", UserRound)}
          {accountLink("/settings", "Settings", Settings)}
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="flex min-h-12 w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {!themeReady || resolvedTheme !== "dark" ? (
              <Moon className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <Sun className="size-4 shrink-0" aria-hidden="true" />
            )}
            Switch to {resolvedTheme === "dark" ? "light" : "dark"} theme
          </button>
          <div className="my-2 border-t" />
          <div className="rounded-control border border-destructive/20 bg-destructive/[0.06] px-3 text-destructive [&_button]:w-full [&_button]:justify-start [&_button]:px-0 [&_button]:text-destructive [&_button:hover]:bg-destructive/[0.06] [&_button:focus-visible]:ring-destructive/30">
            <SignOutButton />
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function MobileBottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const compact = useSyncExternalStore(subscribeToSmallMobile, isSmallMobile, () => false);
  const compactOnlyHref = role === "STUDENT" ? "/performance" : "/admin/reports";
  const primary = mobilePrimaryNavigation[role].filter((item) => !compact || item.href !== compactOnlyHref);
  const primaryHrefs = new Set(primary.map((item) => item.href));
  const secondaryLinks = accountNavigation(role).filter((item) => !primaryHrefs.has(item.href));
  const moreActive =
    (role === "ADMIN" && pathname === "/profile") ||
    pathname === "/settings" ||
    secondaryLinks.some((item) => isRouteActive(pathname, item.href));

  return (
    <div className="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-30 mx-auto w-[calc(100%-1rem)] lg:hidden">
      <nav
        aria-label="Primary mobile navigation"
        className={cn(
          "grid gap-0.5 rounded-[2rem] border border-white/55 bg-background/80 px-1.5 py-1.5 shadow-popup ring-1 ring-black/5 backdrop-blur-lg backdrop-saturate-150 dark:border-white/10 dark:ring-white/5",
          compact ? "grid-cols-5" : "grid-cols-6",
        )}
      >
        {primary.map(({ href, label, shortLabel, icon: Icon }) => {
          const active = isPrimaryRouteActive(pathname, href, role);
          return (
            <Link
              key={href}
              href={href}
              prefetch="prefetch"
              aria-label={label}
              aria-current={active ? "page" : undefined}
              title={label}
              className={cn(
                "relative isolate flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 text-[0.625rem] font-medium leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none active:scale-[0.97]",
                active
                  ? "text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted/70",
              )}
            >
              {active && <ActivePillIndicator role={role} />}
              <span className="relative z-10 flex flex-col items-center justify-center gap-1">
                <NavigationGlyph href={href} icon={Icon} active={active} />
                <span className="max-w-full truncate">{shortLabel}</span>
              </span>
            </Link>
          );
        })}
        <MoreSheet role={role} pathname={pathname} secondaryLinks={secondaryLinks} isActive={moreActive} />
      </nav>
    </div>
  );
}
