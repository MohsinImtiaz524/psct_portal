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
  LockKeyhole,
  MessageCircle,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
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
    { href: "/chat", label: "Chatbot", shortLabel: "Chat", icon: MessageCircle },
    { href: "/performance", label: "Performance", shortLabel: "Progress", icon: BarChart3 },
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

function NavigationGlyph({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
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
        <Icon className="size-5" strokeWidth={active ? 2.25 : 2} aria-hidden="true" />
      </motion.span>
    </AnimatePresence>
  </span>;
}

function ActivePillIndicator() {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };
  return <motion.span
    initial={{ scaleX: 0.18, scaleY: 0.2, opacity: 0.65 }}
    animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
    transition={transition}
    className="absolute inset-0 z-0 origin-center rounded-full border border-foreground/15 bg-secondary shadow-subtle dark:border-primary/40 dark:bg-primary"
  />;
}

function MoreSheet({ role, pathname, secondaryLinks, isActive, previousActive }: {
  role: Role;
  pathname: string;
  secondaryLinks: NavigationItem[];
  isActive: boolean;
  previousActive: boolean;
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
        <NavigationGlyph icon={Icon} active={active} />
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
              moreSelected ? "text-secondary-foreground dark:text-primary-foreground"
                : "text-muted-foreground hover:bg-muted/70",
            )}
          />
        }
      >
        {moreSelected && <ActivePillIndicator />}
        {!moreSelected && !previousActive && <span aria-hidden="true" className="absolute right-[-0.25rem] top-1/4 z-20 h-1/2 w-px bg-border/60" />}
        <span className="relative z-10 flex flex-col items-center justify-center gap-1">
          <NavigationGlyph icon={Ellipsis} active={moreSelected} />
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
          <div className="flex min-h-12 items-center gap-3 rounded-control border border-border bg-muted/45 px-3 py-2 text-sm font-medium text-muted-foreground" aria-label="Mock Tests locked">
            <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">Mock Tests</span>
            <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Coming soon</span>
          </div>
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
                <NavigationGlyph icon={Icon} active={active} />
                {label}
              </Link>
            );
          })}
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

export function MobileBottomNav({ role, arenaEnabled = false }: { role: Role; arenaEnabled?: boolean }) {
  const pathname = usePathname();
  const compact = useSyncExternalStore(subscribeToSmallMobile, isSmallMobile, () => false);
  const compactOnlyHref = role === "STUDENT" ? "/performance" : "/admin/reports";
  const primary = mobilePrimaryNavigation[role].filter((item) => !compact || item.href !== compactOnlyHref);
  const columnsClass = primary.length === 3 ? "grid-cols-4" : primary.length === 4 ? "grid-cols-5" : "grid-cols-6";
  const primaryHrefs = new Set(primary.map((item) => item.href));
  const secondaryLinks = accountNavigation(role, arenaEnabled).filter((item) => !primaryHrefs.has(item.href));
  const moreActive =
    pathname === "/settings" ||
    secondaryLinks.some((item) => isRouteActive(pathname, item.href));
  const lastPrimary = primary.at(-1);
  const lastPrimaryActive = lastPrimary ? isPrimaryRouteActive(pathname, lastPrimary.href, role) : false;

  return (
    <div className="fixed inset-x-2 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 mx-auto w-[calc(100%-1rem)] lg:hidden">
      <nav
        aria-label="Primary mobile navigation"
        className={cn(
          "grid gap-0.5 rounded-[2rem] border border-border bg-card px-1.5 py-1.5 shadow-popup",
          columnsClass,
        )}
      >
        {primary.map(({ href, label, shortLabel, icon: Icon }, index) => {
          const active = isPrimaryRouteActive(pathname, href, role);
          const nextActive = index < primary.length - 1
            ? isPrimaryRouteActive(pathname, primary[index + 1].href, role)
            : moreActive;
          return (
            <Link
              key={href}
              href={href}
              prefetch="prefetch"
              onClick={() => { if (href === "/chat") { if (active) window.dispatchEvent(new Event("nsct-chat-new")); else sessionStorage.setItem("nsct-ai-start-new", "1"); } }}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              title={label}
              className={cn(
                "relative isolate flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 text-[0.625rem] font-medium leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none active:scale-[0.97]",
                active
                  ? "text-secondary-foreground dark:text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted/70",
              )}
            >
              {active && <ActivePillIndicator />}
              {!active && !nextActive && <span aria-hidden="true" className="absolute right-[-0.25rem] top-1/4 z-20 h-1/2 w-px bg-border/60" />}
              <span className="relative z-10 flex flex-col items-center justify-center gap-1">
                <NavigationGlyph icon={Icon} active={active} />
                <span className="max-w-full truncate">{shortLabel}</span>
              </span>
            </Link>
          );
        })}
        <MoreSheet role={role} pathname={pathname} secondaryLinks={secondaryLinks} isActive={moreActive} previousActive={lastPrimaryActive} />
      </nav>
    </div>
  );
}
