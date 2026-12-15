import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ForbiddenState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { QuestionEditor } from "@/modules/questions/components/workspace";
async function Content({ params }: { params: Promise<{ id: string }> }) { const user = await pagePrincipal(); if (user.role !== "ADMIN") return <ForbiddenState title="Administrator access required" description="You cannot manage questions." />; const parsed = z.uuid().safeParse((await params).id); if (!parsed.success) notFound(); return <QuestionEditor userId={user.id} id={parsed.data} />; }
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <Suspense fallback={<LoadingState label="Loading MCQ" />}><Content params={params} /></Suspense>; }
