import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/feedback/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
import { ProfileForm } from "@/modules/auth/components/auth-forms";

async function AccountContent() {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT" && user.role !== "ADMIN") redirect("/profile");
  const profile = await getAuthService().getProfile(user);
  return <><PageHeader title="Edit profile" description="Update your account and academic details." hideTitleOnMobile actions={<Link href="/profile" className={buttonVariants({ variant: "outline" })}>Back to profile</Link>} /><section className="mx-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-4 shadow-subtle sm:p-6"><ProfileForm data={profile} /></section></>;
}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading profile editor" />}><AccountContent /></Suspense>; }
