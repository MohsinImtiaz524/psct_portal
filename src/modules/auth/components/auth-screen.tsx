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
const copy = {
 login: ["Welcome back", "Sign in to continue."],
 signup: ["Create your account", "Start using the portal right away. You can verify your email later from your overview."],
 "forgot-password": ["Forgot your password?", "Request a private, single-use link to choose a new password."],
 "reset-password": ["Choose a new password", "Use at least 12 characters. Your other sessions will be signed out."],
 "verify-email": ["Verify your email", "Confirm your email address whenever you’re ready."],
};
async function Content({mode}:{mode:Mode}) {
 await connection();
 let principal=null;
 try { principal=await currentPrincipal(); } catch { /* Public account forms must render even when session infrastructure is unavailable. */ }
 if(principal && (mode==="login" || mode==="signup")) redirect(roleHome(principal.role));
 let info: Awaited<ReturnType<ReturnType<typeof getAuthService>["publicInfo"]>> | undefined;
 try { info=await getAuthService().publicInfo(); } catch { /* The form remains accessible; submit handlers report backend failures. */ }
 return <section className={`auth-card w-full max-w-lg space-y-4 rounded-surface border bg-card p-5 shadow-subtle sm:space-y-6 sm:p-8 ${mode === "login" || mode === "signup" ? "auth-flow" : ""}`}>
  <header className="space-y-1"><h1 className="text-page font-semibold tracking-tight">{copy[mode][0]}</h1><p className="text-sm leading-relaxed text-muted-foreground">{copy[mode][1]}</p></header>
  {mode==="signup" && info && !info.registrationEnabled && <Notice title="Registration temporarily unavailable">Please check back later. Existing students can still sign in.</Notice>}
  {mode==="login" && <LoginForm />}
  {mode==="signup" && <SignupForm enabled={Boolean(info?.registrationEnabled)} />}
  {mode==="forgot-password" && <><RequestEmailForm purpose="recovery" enabled={info?.emailAvailable !== false} />{info?.emailAvailable === false && <Notice title="Email service unavailable">Password recovery is temporarily unavailable. Please try again later.</Notice>}</>}
  {(mode==="verify-email"||mode==="reset-password") && <TokenForm purpose={mode==="verify-email"?"verify":"reset"} />}
  {mode==="verify-email" && <div className="space-y-4 border-t pt-5"><h2 className="text-sm font-medium">Need another verification link?</h2><RequestEmailForm purpose="resend-verification" enabled={info?.emailAvailable !== false} />{info?.emailAvailable === false && <p className="text-sm text-muted-foreground">Email requests are temporarily unavailable.</p>}</div>}
  <nav aria-label="Account help" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t pt-4 text-sm sm:justify-start sm:gap-x-5 sm:pt-5">
   {mode!=="login" && <Link className="underline underline-offset-4" href="/login">Sign in</Link>}
   {mode==="login" && <><Link className="underline underline-offset-4" href="/verify-email">Verify email</Link><Link className="underline underline-offset-4" href="/forgot-password">Forgot password?</Link></>}
   {mode!=="signup" && <Link className="underline underline-offset-4" href="/signup">Create account</Link>}
   {mode==="reset-password" && <Link className="underline underline-offset-4" href="/forgot-password">Request a new link</Link>}
  </nav>
 </section>;
}
export function AuthScreen({mode}:{mode:Mode}) { return <Suspense fallback={<div className="w-full max-w-lg rounded-surface border p-8"><LoadingState label="Loading account form" /></div>}><Content mode={mode}/></Suspense>; }
