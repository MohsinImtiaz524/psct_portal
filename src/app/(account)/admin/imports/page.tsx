import { Suspense } from "react";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { TransferWorkspace } from "@/modules/import-export/components/workspace";
async function Content() { const user = await pagePrincipal(); if (user.role !== "ADMIN") return <ForbiddenState title="Administrator access required" description="You cannot import or export questions." />; return <TransferWorkspace userId={user.id} />; }
export default function Page() { return <Suspense fallback={<LoadingState label="Loading import centre" />}><Content /></Suspense>; }
