import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { currentPrincipal } from "../server/principal";
import { getAuthService } from "../server/runtime";
import { roleHome } from "../contracts";
import { LoginForm, RequestEmailForm, SignupForm, TokenForm } from "./auth-forms";
import { LoadingState } from "@/components/feedback/loading-state";
import { Notice } from "@/components/feedback/notice";

type Mode = "login" | "signup" | "forgot-password" | "reset-password" | "verify-email";
const copy: Record<Mode, [string, string, string]> = {
  login: ["Welcome back", "Sign in to continue.", "NSCT Prep Portal"],
  signup: ["Create your account", "Start using the portal right away. You can verify your email later from your overview.", "Get started"],
  "forgot-password": ["Forgot your password?", "Request a private, single-use link to choose a new password.", "Account recovery"],
  "reset-password": ["Choose a new password", "Use at least 12 characters. Your other sessions will be signed out.", "Security"],
  "verify-email": ["Verify your email", "Confirm your email address whenever you’re ready.", "Verification"],
};

async function Content({ mode }: { mode: Mode }) {
  await connection();
  let principal = null;
  try { principal = await currentPrincipal(); } catch { /* Public account forms must render even when session infrastructure is unavailable. */ }
  if (principal && (mode === "login" || mode === "signup")) redirect(roleHome(principal.role));
  let info: Awaited<ReturnType<ReturnType<typeof getAuthService>["publicInfo"]>> | undefined;
  try { info = await getAuthService().publicInfo(); } catch { /* The form remains accessible; submit handlers report backend failures. */ }
  const [title, subtitle, kicker] = copy[mode];
  return (
    <section
      className={`auth-card w-full max-w-lg space-y-5 rounded-surface border border-foreground/20 bg-card p-6 shadow-feature sm:space-y-6 sm:p-8 dark:border-border ${mode === "login" || mode === "signup" ? "auth-flow" : ""}`}
    >
      <header className="space-y-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs font-semibold text-foreground dark:bg-secondary">
          <span aria-hidden="true" className="text-brand-green">✦</span>
          {kicker}
        </p>
        <h1 className="text-page font-bold tracking-tight text-foreground">{title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
      </header>
      {mode === "signup" && info && !info.registrationEnabled && (
        <Notice title="Registration temporarily unavailable">Please check back later. Existing students can still sign in.</Notice>
      )}
      {mode === "login" && <LoginForm />}
      {mode === "signup" && <SignupForm enabled={Boolean(info?.registrationEnabled)} />}
      {mode === "forgot-password" && (
        <>
          <RequestEmailForm purpose="recovery" enabled={info?.emailAvailable !== false} />
          {info?.emailAvailable === false && (
            <Notice title="Email service unavailable">Password recovery is temporarily unavailable. Please try again later.</Notice>
          )}
        </>
      )}
      {(mode === "verify-email" || mode === "reset-password") && (
        <TokenForm purpose={mode === "verify-email" ? "verify" : "reset"} emailAvailable={info?.emailAvailable !== false} />
      )}
      <nav
        aria-label="Account help"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-4 text-sm text-muted-foreground sm:justify-start sm:gap-x-5 sm:pt-5"
      >
        {mode !== "login" && <Link className="font-medium text-foreground underline underline-offset-4 hover:text-brand-green" href="/login">Sign in</Link>}
        {mode === "login" && (
          <>
            <Link className="font-medium text-foreground underline underline-offset-4 hover:text-brand-green" href="/verify-email">Verify email</Link>
            <Link className="font-medium text-foreground underline underline-offset-4 hover:text-brand-green" href="/forgot-password">Forgot password?</Link>
          </>
        )}
        {mode !== "signup" && <Link className="font-medium text-foreground underline underline-offset-4 hover:text-brand-green" href="/signup">Create account</Link>}
        {mode === "reset-password" && <Link className="font-medium text-foreground underline underline-offset-4 hover:text-brand-green" href="/forgot-password">Request a new link</Link>}
      </nav>
    </section>
  );
}

export function AuthScreen({ mode }: { mode: Mode }) {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-lg rounded-surface border border-border bg-card p-8 shadow-subtle">
          <LoadingState label="Loading account form" />
        </div>
      }
    >
      <Content mode={mode} />
    </Suspense>
  );
}
