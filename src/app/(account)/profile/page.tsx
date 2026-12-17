import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
import { ProfileForm } from "@/modules/auth/components/auth-forms";
import { PageHeader } from "@/components/shared/page-header";
async function AccountContent(){const user=await pagePrincipal();const profile=await getAuthService().getProfile(user);return <><PageHeader title="Your profile" description="Add your academic details when you are ready. Programme changes apply to future eligibility and preserve your existing history." hideTitleOnMobile/><section className="max-w-reading space-y-6 rounded-surface border p-6 sm:p-8"><p className="text-sm text-muted-foreground">Signed in as {profile.email}</p><ProfileForm data={profile}/></section></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading profile" />}><AccountContent /></Suspense>; }
