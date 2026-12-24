import { Suspense } from "react";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { FriendsCircle } from "@/modules/arena/components/FriendsCircle";
async function FriendsContent() { await pagePrincipal(); return <FriendsCircle />; }
export default function Page() { return <Suspense fallback={<LoadingState label="Loading friends" />}><FriendsContent /></Suspense>; }
