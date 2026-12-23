import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { ArenaWelcomeFlow } from "@/modules/arena/components/ArenaWelcomeFlow";

export default function ArenaWelcomePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading welcome flow" />}>
      <ArenaWelcomeFlow />
    </Suspense>
  );
}
