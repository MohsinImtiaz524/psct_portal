import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { StudentSubjectWorkspace } from "@/modules/student-dashboard/components/workspace";
async function Content({ params }: { params: Promise<{ id: string }> }) { const user = await pagePrincipal(); if (user.role !== "STUDENT") redirect("/admin"); const parsed = z.uuid().safeParse((await params).id); if (!parsed.success) notFound(); return <StudentSubjectWorkspace userId={user.id} id={parsed.data} />; }
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <Suspense fallback={<LoadingState label="Loading topics" />}><Content params={params} /></Suspense>; }
