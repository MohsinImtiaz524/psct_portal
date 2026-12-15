import { Suspense } from "react";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { QuestionBank } from "@/modules/questions/components/workspace";
async function Content() { const user = await pagePrincipal(); if (user.role !== "ADMIN") return <ForbiddenState title="Administrator access required" description="You cannot manage questions." />; return <QuestionBank userId={user.id} />; }
export default function Page() { return <Suspense fallback={<LoadingState label="Loading question bank" />}><Content /></Suspense>; }
