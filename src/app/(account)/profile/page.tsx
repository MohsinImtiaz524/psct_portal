import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
import { ProfileSummary } from "@/modules/auth/components/profile-summary";
import { PageHeader } from "@/components/shared/page-header";
async function AccountContent(){const user=await pagePrincipal();const authService=getAuthService();const [profile,progress]=await Promise.all([authService.getProfile(user),user.role === "STUDENT" ? authService.getProfileProgress(user) : Promise.resolve({ completionPercent: 100, completedFields: ["name"] })]);return <><PageHeader title="Your profile" description="Review your account and academic details." hideTitleOnMobile/><ProfileSummary profile={profile} progress={progress}/></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading profile" />}><AccountContent /></Suspense>; }
