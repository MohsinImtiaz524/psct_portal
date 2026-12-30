import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/feedback/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
import { ProfileEditorDialog } from "@/modules/auth/components/auth-forms";

async function AccountContent() {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT" && user.role !== "ADMIN") redirect("/profile");
  const profile = await getAuthService().getProfile(user);
  return <>
    <PageHeader title="Edit profile" hideTitleOnMobile actions={<Link href="/profile" className={buttonVariants({ variant: "outline" })}>Back to profile</Link>} />
    <ProfileEditorDialog data={profile} />
  </>;
}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading profile editor" />}><AccountContent /></Suspense>; }
