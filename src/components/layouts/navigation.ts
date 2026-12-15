import { LayoutDashboard, ShieldCheck, BookOpen, GraduationCap, UserRound, KeyRound, History, BarChart3, type LucideIcon } from "lucide-react";

export type NavigationItem = { href: string; label: string; icon: LucideIcon };
export function accountNavigation(role: "STUDENT" | "ADMIN"): NavigationItem[] {
  // Register feature links here only when the corresponding vertical slice is usable.
  return [
    role === "ADMIN" ? { href: "/admin", label: "Overview", icon: ShieldCheck } : { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    ...(role === "ADMIN" ? [{ href: "/admin/programmes", label: "Programmes", icon: GraduationCap }, { href: "/admin/subjects", label: "Subjects", icon: BookOpen }, { href: "/admin/questions", label: "Question bank", icon: BookOpen }] : []),
    ...(role === "ADMIN" ? [{ href: "/admin/imports", label: "Import & export", icon: BookOpen }, { href: "/admin/reports", label: "Reports", icon: BarChart3 }] : [{ href: "/subjects", label: "Subjects", icon: BookOpen }, { href: "/history", label: "History", icon: History }, { href: "/performance", label: "Performance", icon: BarChart3 }]),
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/settings", label: "Security", icon: KeyRound },
  ];
}
