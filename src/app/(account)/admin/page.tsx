import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { PageHeader } from "@/components/shared/page-header";
import { ForbiddenState } from "@/components/feedback/states";
async function AccountContent(){const user=await pagePrincipal();if(user.role!=="ADMIN")return <ForbiddenState title="Administrator access required" description="This account does not have permission to open administration."/>;return <PageHeader title="Administration" description="You are signed in with administrator access. Manage your profile and account security from the account navigation."/>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading admin" />}><AccountContent /></Suspense>; }
