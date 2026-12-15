import { Suspense } from "react";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { StudentWorkspace } from "@/modules/student-dashboard/components/workspace";
async function Content() { const user = await pagePrincipal(); if (user.role !== "STUDENT") redirect("/admin"); return <StudentWorkspace userId={user.id} name={user.name} />; }
export default function Page() { return <Suspense fallback={<LoadingState label="Loading subjects" />}><Content /></Suspense>; }
