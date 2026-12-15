import { Suspense } from "react";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { AcademicWorkspace } from "@/modules/taxonomy/components/workspace";
async function Content(){const user=await pagePrincipal();if(user.role!=="ADMIN")return <ForbiddenState title="Administrator access required" description="You do not have permission to manage academic records."/>;return <AcademicWorkspace entity="programmes" userId={user.id}/>;}
export default function Page(){return <Suspense fallback={<LoadingState label="Loading academic management"/>}><Content/></Suspense>;}
