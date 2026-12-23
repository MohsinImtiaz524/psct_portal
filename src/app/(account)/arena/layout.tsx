import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { isArenaEnabled } from "@/modules/arena/flag";
import { LoadingState } from "@/components/feedback/loading-state";

async function ArenaAccess({ children }: { children: ReactNode }) {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT" || !isArenaEnabled()) notFound();
  return children;
}

export default function ArenaLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingState label="Loading Learning Arena" />}>
    <ArenaAccess>{children}</ArenaAccess>
  </Suspense>;
}
