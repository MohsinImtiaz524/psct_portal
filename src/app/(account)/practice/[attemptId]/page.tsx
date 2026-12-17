import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { PracticeWorkspace } from "@/modules/practice/components/PracticeWorkspace";

async function PracticeAttemptContent({ params }: { params: Promise<{ attemptId: string }> }) {
  await requirePrincipal("STUDENT");
  const { attemptId } = await params;
  return <PracticeWorkspace attemptId={attemptId} />;
}

export default function PracticeAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  return (
    <Suspense fallback={<LoadingState label="Loading practice session" />}>
      <PracticeAttemptContent params={params} />
    </Suspense>
  );
}
