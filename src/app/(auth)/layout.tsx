import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";
export default function AuthLayout({children}:{children:ReactNode}) { return <div className="flex flex-1 flex-col">
 <header className="mx-auto flex w-full max-w-content items-center justify-between gap-4 px-5 py-5 sm:px-8"><Link href="/" className="text-base font-semibold tracking-tight">NSCT<span className="ml-2 font-normal text-muted-foreground">Practice Portal</span></Link><ThemeToggle/></header>
 <main className="flex flex-1 items-start justify-center px-5 py-8 sm:py-12">{children}</main>
 <footer className="px-5 py-6 text-center text-xs text-muted-foreground">Independent preparation. Not the official NSCT examination system.</footer>
 </div>; }
