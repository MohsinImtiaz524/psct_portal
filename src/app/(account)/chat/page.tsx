import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/feedback/loading-state";
import { pagePrincipal } from "@/modules/auth/server/principal";
import { ChatWorkspace } from "@/modules/chatbot/components/ChatWorkspace";
import { groqModel } from "@/modules/chatbot/server/groq";

async function ChatContent() {
  const user = await pagePrincipal();
  if (user.role !== "STUDENT") redirect("/dashboard");
  return <ChatWorkspace initialHasGroqKey={Boolean(user.hasGroqKey)} initialModel={groqModel} />;
}

export default function ChatPage() {
  return <Suspense fallback={<LoadingState label="Loading chatbot" />}><ChatContent /></Suspense>;
}
