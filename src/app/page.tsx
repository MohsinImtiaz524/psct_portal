import Link from "next/link";

export default function Home() {
  return <main className="flex flex-1 items-center justify-center p-6">
    <p className="text-sm text-muted-foreground">Continue to <Link className="font-medium text-foreground underline underline-offset-4" href="/login">sign in</Link>.</p>
  </main>;
}
