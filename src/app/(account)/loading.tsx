import { LoadingState } from "@/components/feedback/loading-state";

// Keep the account shell mounted while the next page streams in.
export default function Loading() {
  return <LoadingState label="Loading page content" />;
}
