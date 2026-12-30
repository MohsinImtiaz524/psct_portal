"use client";
import { useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AccountForm } from "./account-form";
import { clearAccountCache } from "./cache-boundary";
import { apiRequest, ApiError } from "@/lib/api-client";
import { changePasswordSchema, emailRequestSchema, loginSchema, resetSchema, roleHome, signupSchema, studentProfileSchema, adminProfileSchema, verifySchema } from "../contracts";
import { Notice } from "@/components/feedback/notice";
import { AsyncButton } from "@/components/feedback/async-button";
import { useState } from "react";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Programme = { id: string; name: string; code: string };
export type ProfileView = { id: string; name: string | null; email: string; emailVerified: boolean; role: "STUDENT" | "ADMIN"; profile: { universityId: string | null; universityName: string | null; programmeId: string | null; semester: number | null } | null; programmes: Programme[] };
const passwordFields = [{ name: "password" as const, label: "New password", type: "password" as const, autoComplete: "new-password", description: "At least 12 characters, up to 72 UTF-8 bytes." }, { name: "confirmPassword" as const, label: "Confirm password", type: "password" as const, autoComplete: "new-password" }];

export function LoginForm() {
  const router = useRouter(); const query = useQueryClient();
  return <AccountForm schema={loginSchema} defaults={{ email: "", password: "" }} submitLabel="Sign in" pendingLabel="Signing in..."
    fields={[{ name: "email", label: "Email address", type: "email", autoComplete: "username" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
    onSubmit={async (values) => {
      await clearAccountCache(query);
      const result = await signIn("credentials", { ...values, redirect: false, redirectTo: "/dashboard" });
      if (result.error) throw new ApiError(result.code === "rate_limited" ? "Too many sign-in attempts. Please try again later." : "Email or password is incorrect, or the account is unavailable.", "SIGNIN_FAILED");
      const profile = await apiRequest<ProfileView>("/api/v1/me");
      await clearAccountCache(query); router.replace(roleHome(profile.role)); router.refresh();
    }} />;
}
export function SignupForm({ enabled }: { enabled: boolean }) {
  const router = useRouter(); const query = useQueryClient();
  return <AccountForm schema={signupSchema} disabled={!enabled} hideOnSuccess defaults={{ email: "", password: "", confirmPassword: "" }} submitLabel="Create student account" pendingLabel="Creating account..."
    fields={[{ name: "email", label: "Email address", type: "email", autoComplete: "email" }, ...passwordFields]}
    onSubmit={async (values) => {
      await apiRequest("/api/v1/auth/signup", values);
      const result = await signIn("credentials", { email: values.email, password: values.password, redirect: false, redirectTo: "/dashboard" });
      if (result.error) throw new ApiError(result.code === "rate_limited" ? "Your account was created. Please sign in after a short pause." : "Your account was created. Sign in to continue.", "SIGNIN_FAILED");
      const profile = await apiRequest<ProfileView>("/api/v1/me");
      await clearAccountCache(query, true); router.replace(roleHome(profile.role)); router.refresh();
      return { message: "Account created." };
    }} />;
}
export function RequestEmailForm({ purpose, enabled, initialEmail = "" }: { purpose: "recovery" | "resend-verification"; enabled: boolean; initialEmail?: string }) {
  return <AccountForm schema={emailRequestSchema} disabled={!enabled} defaults={{ email: initialEmail }} submitLabel={purpose === "resend-verification" ? "Send verification email" : "Request a link"} pendingLabel="Requesting link..."
    fields={[{ name: "email", label: "Email address", type: "email", autoComplete: "email" }]}
    onSubmit={async (values) => {
      const result = await apiRequest<{ message: string }>(`/api/v1/auth/${purpose}`, values);
      if (purpose === "resend-verification") {
        toast.success("Verification email requested", { description: "Check your inbox and click the verification link." });
        return;
      }
      return result;
    }} />;
}
const subscribeHash = (callback: () => void) => { window.addEventListener("hashchange", callback); return () => window.removeEventListener("hashchange", callback); };
const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
export function TokenForm({ purpose, emailAvailable = true }: { purpose: "verify" | "reset"; emailAvailable?: boolean }) {
  const query = useQueryClient();
  const token = useSyncExternalStore(subscribeHash, readToken, () => "");
  const [message, setMessage] = useRouteFeedbackState<string | undefined>(undefined); const [failure, setFailure] = useRouteFeedbackState<string | undefined>(undefined); const [pending, setPending] = useState(false);
  if (message) return <div className="space-y-5"><Notice tone="success" title="Account updated">{message}</Notice><Link className="text-sm underline underline-offset-4" href="/login">Return to sign in</Link></div>;
  if (!token) return <div className="space-y-4"><Notice title="Open your email link">Use the link from your email to verify your address.</Notice>{purpose === "verify" && <div className="space-y-3 border-t pt-4"><h2 className="text-sm font-medium">Need another verification link?</h2>{emailAvailable ? <RequestEmailForm purpose="resend-verification" enabled /> : <p className="text-sm text-muted-foreground">Email requests are temporarily unavailable. Please try again later.</p>}</div>}</div>;
  if (purpose === "reset") return <AccountForm schema={resetSchema} defaults={{ token, password: "", confirmPassword: "" }} fields={passwordFields} submitLabel="Reset password" pendingLabel="Updating password..." hideOnSuccess
    onSubmit={async (values) => { const result = await apiRequest<{message:string}>("/api/v1/auth/reset-password", values); await clearAccountCache(query, true); history.replaceState(null, "", location.pathname); setMessage(result.message); }} />;
  return <div className="space-y-5">{failure && <Notice tone="error" title="Could not verify email">{failure}</Notice>}
    <AsyncButton className="w-full" pending={pending} pendingLabel="Verifying..." onClick={async () => {
      setPending(true); setFailure(undefined);
      try { const parsed = verifySchema.safeParse({token}); if (!parsed.success) throw new ApiError("This link is invalid or expired. Request a new one.", "INVALID_LINK");
        const result = await apiRequest<{message:string}>("/api/v1/auth/verify-email", parsed.data); history.replaceState(null, "", location.pathname); setMessage(result.message);
      } catch (error) { setFailure(error instanceof ApiError ? error.message : "Could not connect. Please try again."); } finally { setPending(false); }
    }}>Verify email address</AsyncButton></div>;
}
export function ProfileEditorDialog({ data }: { data: ProfileView }) {
  const router = useRouter();
  const content = useRef<HTMLDivElement>(null);

  return <Dialog open onOpenChange={(nextOpen) => {
    if (!nextOpen && !content.current?.querySelector('form [aria-busy="true"]')) router.replace("/profile");
  }}>
    <DialogContent ref={content} className="sm:max-w-xl">
      <DialogHeader className="pr-8">
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>Update your account and academic details.</DialogDescription>
      </DialogHeader>
      <ProfileForm data={data} />
    </DialogContent>
  </Dialog>;
}

function ProfileForm({ data }: { data: ProfileView }) {
  const router = useRouter();
  const query = useQueryClient();
  const universities = useQuery({ queryKey: ["universities", "profile"], queryFn: () => apiRequest<{ id: string; name: string }[]>("/api/v1/universities"), enabled: data.role === "STUDENT" });

  async function saveProfile(values: { name: string }) {
    const result = await apiRequest<{ message: string }>("/api/v1/me", values, "PATCH");
    await Promise.all([
      query.invalidateQueries({ queryKey: ["me-profile"] }),
      query.invalidateQueries({ queryKey: ["profile-progress"] }),
      query.invalidateQueries({ queryKey: ["student-dashboard", data.id] }),
    ]);
    router.refresh();
    return result;
  }

  if (data.role === "ADMIN") return <AccountForm schema={adminProfileSchema} defaults={{ name: data.name ?? "" }} fields={[{ name: "name", label: "Full name", autoComplete: "name" }]} submitLabel="Save profile" pendingLabel="Saving..." onSubmit={saveProfile} />;
  const universityOptions = universities.data ?? (data.profile?.universityId && data.profile.universityName ? [{ id: data.profile.universityId, name: data.profile.universityName }] : []);
  return <div className="space-y-4">
    {universities.isPending && <p role="status" className="text-sm text-muted-foreground">Loading university choices…</p>}
    {universities.isError && <Notice tone="error" title="University choices could not load"
      action={<AsyncButton type="button" size="sm" variant="outline" pending={universities.isFetching} pendingLabel="Retrying…" onClick={() => void universities.refetch()}>Retry</AsyncButton>} />}
    <AccountForm schema={studentProfileSchema}
      defaults={{ name: data.name ?? "", universityId: data.profile?.universityId ?? "", programmeId: data.profile?.programmeId ?? "", semester: data.profile?.semester ?? undefined }}
      fields={[
        { name: "name", label: "Full name", autoComplete: "name" },
        { name: "universityId", label: "University", options: universityOptions },
        { name: "programmeId", label: "Programme", options: data.programmes },
        { name: "semester", label: "Semester", type: "number" },
      ]}
      submitLabel="Save profile" pendingLabel="Saving..." onSubmit={saveProfile} />
  </div>;
}
export function PasswordForm() {
  const router=useRouter();const query=useQueryClient();
  return <AccountForm schema={changePasswordSchema} defaults={{currentPassword:"",password:"",confirmPassword:""}} fields={[{name:"currentPassword",label:"Current password",type:"password",autoComplete:"current-password"},...passwordFields]}
    submitLabel="Update password" pendingLabel="Updating..." onSubmit={async(values)=>{await apiRequest("/api/v1/me/password",values);await signOut({redirect:false});await clearAccountCache(query,true);router.replace("/login?updated=1");router.refresh();}} />;
}
export function SignOutButton() {
  const router=useRouter();const query=useQueryClient();const [pending,setPending]=useState(false);const [error,setError]=useRouteFeedbackState(false);
  return <div>{error && <p role="alert" className="text-sm text-destructive">Sign out failed. Try again.</p>}<AsyncButton type="button" variant="ghost" pending={pending} pendingLabel="Signing out..." onClick={async()=>{setPending(true);setError(false);try{await signOut({redirect:false});await clearAccountCache(query,true);router.replace("/login");router.refresh();}catch{setError(true);}finally{setPending(false);}}}><LogOut aria-hidden="true" />Sign out</AsyncButton></div>;
}
