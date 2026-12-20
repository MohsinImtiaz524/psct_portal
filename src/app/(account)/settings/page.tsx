import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { PasswordForm } from "@/modules/auth/components/auth-forms";
import { PageHeader } from "@/components/shared/page-header";
import { PwaInstallSettings } from "@/components/layouts/pwa-install-prompt";
import { PushReminderOptIn, PushReminderSettingsButton } from "@/components/layouts/push-reminder-opt-in";
import { KeySettings } from "@/modules/chatbot/components/KeySettings";
async function AccountContent(){const user=await pagePrincipal();return <><PageHeader title="Settings" description="Manage sign-in security, chatbot access, and reminders." hideTitleOnMobile/>{user.role === "STUDENT" && <KeySettings/>}<section aria-labelledby="password-security-title" className="max-w-reading space-y-5 rounded-surface border p-6 sm:p-8"><div><h2 id="password-security-title" className="font-semibold">Password and sign-in security</h2><p className="mt-1 text-sm text-muted-foreground">Changing your password signs out your existing sessions.</p></div><PasswordForm/></section><section aria-labelledby="push-reminders-title" className="max-w-reading space-y-4 rounded-surface border bg-card p-6 sm:p-8"><div><h2 id="push-reminders-title" className="font-semibold">Daily reminders</h2><p className="mt-1 text-sm text-muted-foreground">Manage push reminders for this device. The setting works independently of your sign-in session.</p></div><PushReminderSettingsButton /></section><PushReminderOptIn /><PwaInstallSettings /></>;}

export default function Page() { return <Suspense fallback={<LoadingState label="Loading settings" />}><AccountContent /></Suspense>; }
