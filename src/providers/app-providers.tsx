"use client";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { createQueryClient } from "@/lib/query-client";
import { Toaster } from "@/components/ui/sonner";
import { AuthCacheBoundary } from "@/modules/auth/components/cache-boundary";
import { observeRoute } from "@/hooks/route-feedback";
import { PushReminderOptIn } from "@/components/layouts/push-reminder-opt-in";

function RouteFeedbackObserver() {
  const pathname = usePathname();
  useEffect(() => { observeRoute(pathname); }, [pathname]);
  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <Suspense fallback={null}><RouteFeedbackObserver /></Suspense><AuthCacheBoundary />{children}<PushReminderOptIn /><Toaster />
    </ThemeProvider>
  </QueryClientProvider>;
}
