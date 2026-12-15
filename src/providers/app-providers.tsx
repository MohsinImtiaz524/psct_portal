"use client";
import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { createQueryClient } from "@/lib/query-client";
import { Toaster } from "@/components/ui/sonner";
import { AuthCacheBoundary } from "@/modules/auth/components/cache-boundary";
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AuthCacheBoundary />{children}<Toaster />
    </ThemeProvider>
  </QueryClientProvider>;
}
