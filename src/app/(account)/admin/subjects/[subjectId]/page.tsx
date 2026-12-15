import { Suspense } from "react";
import { z } from "zod";
import { notFound } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { AcademicWorkspace } from "@/modules/taxonomy/components/workspace";
async function Content({params}:{params:Promise<{subjectId:string}>}){const user=await pagePrincipal();if(user.role!=="ADMIN")return <ForbiddenState title="Administrator access required" description="You do not have permission to manage academic records."/>;const parsed=z.uuid().safeParse((await params).subjectId);if(!parsed.success)notFound();return <AcademicWorkspace entity="topics" subjectId={parsed.data} userId={user.id}/>;}
export default function Page({params}:{params:Promise<{subjectId:string}>}){return <Suspense fallback={<LoadingState label="Loading subject"/>}><Content params={params}/></Suspense>;}
