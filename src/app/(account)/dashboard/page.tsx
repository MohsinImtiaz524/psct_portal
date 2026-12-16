import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { StudentOverviewWorkspace } from "@/modules/student-analytics/components/StudentOverviewWorkspace";
async function AccountContent(){const user=await pagePrincipal();if(user.role==="ADMIN")redirect("/admin");return <StudentOverviewWorkspace userId={user.id} name={user.name}/>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading dashboard" />}><AccountContent /></Suspense>; }
