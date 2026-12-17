import { Suspense } from "react";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { UniversityWorkspace } from "@/modules/taxonomy/components/university-workspace";
async function Content() { const user = await pagePrincipal(); if (user.role !== "ADMIN") return <ForbiddenState title="Administrator access required" description="You do not have permission to manage universities." />; return <UniversityWorkspace userId={user.id} />; }
export default function Page() { return <Suspense fallback={<LoadingState label="Loading universities" />}><Content /></Suspense>; }
