import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { PasswordForm } from "@/modules/auth/components/auth-forms";
import { PageHeader } from "@/components/shared/page-header";
import { PwaInstallSettings } from "@/components/layouts/pwa-install-prompt";
async function AccountContent(){await pagePrincipal();return <><PageHeader title="Settings" description="Manage your sign-in security and install the portal app on this device." hideTitleOnMobile/><section aria-labelledby="password-security-title" className="max-w-reading space-y-5 rounded-surface border p-6 sm:p-8"><div><h2 id="password-security-title" className="font-semibold">Password and sign-in security</h2><p className="mt-1 text-sm text-muted-foreground">Changing your password signs out your existing sessions.</p></div><PasswordForm/></section><PwaInstallSettings /></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading settings" />}><AccountContent /></Suspense>; }
