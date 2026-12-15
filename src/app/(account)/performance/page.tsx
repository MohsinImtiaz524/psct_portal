import { Suspense } from "react";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { PerformanceWorkspace } from "@/modules/student-analytics/components/PerformanceWorkspace";

async function Content() {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT") redirect("/admin");
  return <PerformanceWorkspace userId={user.id} />;
}

export default function PerformancePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading performance" />}>
      <Content />
    </Suspense>
  );
}
