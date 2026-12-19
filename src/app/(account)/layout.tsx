import { Suspense, type ReactNode } from "react";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { AppShell } from "@/components/layouts/app-shell";
import { currentSession } from "@/modules/auth/server/principal";
import { AccountSessionProvider } from "@/modules/auth/components/account-session-provider";
async function AccountFrame({children}:{children:ReactNode}) { const [user,session]=await Promise.all([pagePrincipal(),currentSession()]);return <AccountSessionProvider session={session}><AppShell role={user.role} name={user.name}>{children}</AppShell></AccountSessionProvider>; }
export default function Layout({children}:{children:ReactNode}) {return <Suspense fallback={<main className="mx-auto w-full max-w-reading p-8"><LoadingState label="Loading your account"/></main>}><AccountFrame>{children}</AccountFrame></Suspense>;}
