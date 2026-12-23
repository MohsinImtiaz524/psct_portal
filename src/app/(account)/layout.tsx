import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { AppShell } from "@/components/layouts/app-shell";
import { currentSession } from "@/modules/auth/server/principal";
import { AccountSessionProvider } from "@/modules/auth/components/account-session-provider";
import { isArenaEnabled } from "@/modules/arena/flag";

async function AccountFrame({ children }: { children: ReactNode }) {
  // Authentication reads can use Web Crypto. Make this account route request-time
  // before starting either read so Next.js does not evaluate them while prerendering.
  await connection();

  const [user, session] = await Promise.all([pagePrincipal(), currentSession()]);

  return (
    <AccountSessionProvider session={session}>
      <AppShell role={user.role} name={user.name} arenaEnabled={user.role === "STUDENT" && isArenaEnabled()}>
        {children}
      </AppShell>
    </AccountSessionProvider>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-reading p-8">
          <LoadingState label="Loading your account" />
        </main>
      }
    >
      <AccountFrame>{children}</AccountFrame>
    </Suspense>
  );
}
