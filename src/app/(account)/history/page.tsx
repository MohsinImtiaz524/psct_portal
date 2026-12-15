import { Suspense } from "react";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { HistoryWorkspace } from "@/modules/student-analytics/components/HistoryWorkspace";

async function Content() {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT") redirect("/admin");
  return <HistoryWorkspace userId={user.id} />;
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading history" />}>
      <Content />
    </Suspense>
  );
}
