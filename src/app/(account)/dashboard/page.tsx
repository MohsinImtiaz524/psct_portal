import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { StudentWorkspace } from "@/modules/student-dashboard/components/workspace";
async function AccountContent(){const user=await pagePrincipal();if(user.role==="ADMIN")redirect("/admin");return <StudentWorkspace userId={user.id} name={user.name} overview/>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading dashboard" />}><AccountContent /></Suspense>; }
