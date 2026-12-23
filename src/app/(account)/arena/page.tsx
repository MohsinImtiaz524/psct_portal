import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { ArenaDashboard } from "@/modules/arena/components/ArenaDashboard";

export default function ArenaPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading your Learning Arena" />}>
      <ArenaDashboard />
    </Suspense>
  );
}
