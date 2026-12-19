import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/feedback/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { AdminKeyPool } from "@/modules/chatbot/components/AdminKeyPool";

async function AiKeyPoolContent() {
  const user = await pagePrincipal();
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <div className="space-y-6 p-5 sm:p-8">
    <PageHeader title="AI key pool" description="Manage verified Groq keys available for trial chat." />
    <AdminKeyPool />
  </div>;
}

export default function AiKeyPoolPage() {
  return <Suspense fallback={<LoadingState label="Loading AI key pool" />}>
    <AiKeyPoolContent />
  </Suspense>;
}
