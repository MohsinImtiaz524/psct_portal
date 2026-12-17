import { Suspense } from "react";
import { redirect } from "next/navigation";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { LoadingState } from "@/components/feedback/loading-state";
import { AdminReportsWorkspace } from "@/modules/admin-reports/components/AdminReportsWorkspace";

async function Content() {
  const user = await pagePrincipal();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return <AdminReportsWorkspace userId={user.id} />;
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading admin reports" />}>
      <Content />
    </Suspense>
  );
}
