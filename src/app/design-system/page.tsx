import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { LoadingState } from "@/components/feedback/loading-state";
import { DesignPreview } from "./preview";

export const metadata = { title: "Design system | OpenMind", robots: { index: false, follow: false } };

async function PreviewPage() {
  await connection();
  // This fixture is not a product route. Production stays closed by default.
  if (process.env.NODE_ENV === "production" && process.env.UI_PREVIEW_ENABLED !== "1") notFound();
  return <DesignPreview />;
}

export default function Page() {
  return <Suspense fallback={<main className="mx-auto w-full max-w-content p-6"><LoadingState label="Loading component preview" /></main>}><PreviewPage /></Suspense>;
}
