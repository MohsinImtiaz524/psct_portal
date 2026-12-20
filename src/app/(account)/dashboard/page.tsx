import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { StudentOverviewWorkspace } from "@/modules/student-analytics/components/StudentOverviewWorkspace";
import { PushReminderOptIn } from "@/components/layouts/push-reminder-opt-in";
import { getAuthService } from "@/modules/auth/server/runtime";
async function AccountContent(){const user=await pagePrincipal();if(user.role==="ADMIN")redirect("/admin");const authService=getAuthService();const [profile,authInfo]=await Promise.all([authService.getProfile(user),authService.publicInfo()]);return <><StudentOverviewWorkspace userId={user.id} name={user.name} email={profile.email} emailVerified={profile.emailVerified} emailAvailable={authInfo.emailAvailable}/><PushReminderOptIn /></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading dashboard" />}><AccountContent /></Suspense>; }
