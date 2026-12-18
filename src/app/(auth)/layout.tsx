import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/shared/theme-toggle";
export default function AuthLayout({children}:{children:ReactNode}) { return <div className="auth-page flex min-h-dvh flex-1 flex-col overflow-x-hidden">
 <header className="mx-auto flex w-full max-w-content items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-5"><Link href="/login" className="flex items-center gap-2 text-base font-semibold tracking-tight"><Image src="/pwa-icon.svg" alt="" width={32} height={32} className="auth-brand-icon rounded-md bg-white p-1" />NSCT Prep Portal</Link><ThemeToggle/></header>
 <main className="flex flex-1 items-center justify-center px-4 py-3 sm:px-5 sm:py-8">{children}</main>
 </div>; }
