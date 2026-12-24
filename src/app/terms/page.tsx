import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Use | OpenMind", robots: { index: false, follow: false } };

export default function TermsPage() {
  return <main className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8"><h1 className="text-3xl font-bold tracking-tight">OpenMind Terms of Use</h1><p className="mt-3 text-sm text-muted-foreground">Last updated: December 24, 2026</p><div className="mt-8 space-y-6 text-sm leading-7 text-muted-foreground"><section><h2 className="text-lg font-semibold text-foreground">Using OpenMind</h2><p>OpenMind provides learning, practice, and assessment tools. Use the service lawfully, keep your account secure, and do not copy, abuse, or attempt to disrupt the platform.</p></section><section><h2 className="text-lg font-semibold text-foreground">Learning content</h2><p>OpenMind content is educational support, not a guarantee of examination results. Check important academic requirements with your institution.</p></section><section><h2 className="text-lg font-semibold text-foreground">Account and changes</h2><p>You are responsible for activity under your account. We may update these terms as the product and its safeguards evolve, with notice where required.</p></section></div></main>;
}
