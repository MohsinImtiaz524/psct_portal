import { requirePrincipal } from "@/modules/auth/server/principal";
import { PracticeWorkspace } from "@/modules/practice/components/PracticeWorkspace";

export default async function PracticeAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  await requirePrincipal("STUDENT");
  const { attemptId } = await params;
  return <PracticeWorkspace attemptId={attemptId} />;
}
