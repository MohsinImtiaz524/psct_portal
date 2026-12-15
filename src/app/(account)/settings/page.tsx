import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { PasswordForm } from "@/modules/auth/components/auth-forms";
import { PageHeader } from "@/components/shared/page-header";
async function AccountContent(){await pagePrincipal();return <><PageHeader title="Account security" description="Changing your password signs out your existing sessions. Use a unique password you do not use elsewhere."/><section className="max-w-reading rounded-surface border p-6 sm:p-8"><PasswordForm/></section></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading settings" />}><AccountContent /></Suspense>; }
