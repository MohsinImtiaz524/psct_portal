"use client";
import { ErrorState } from "@/components/feedback/states";
export default function Error({retry}:{error:unknown;retry:()=>void}){return <main className="mx-auto w-full max-w-reading p-6"><ErrorState title="This page could not load" description="Please try again. Your saved information remains unchanged." onRetry={retry}/></main>;}
