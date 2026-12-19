"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Send } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AgentLoader, type AgentLoaderStage } from "@/components/feedback/agent-loader";
import { TutorAnswer } from "@/modules/chatbot/components/TutorAnswer";
import { AnswerActions } from "@/modules/chatbot/components/AnswerActions";
import { tutorProgressForQuery } from "@/modules/chatbot/components/tutor-progress";

type Message = { id: string; role: "assistant" | "user"; content: string };
type State = { conversationId: string | null; messages: Message[]; used: number; remaining: number; hasKey: boolean };
const welcomeMessage = "Hi! Ask me anything you’re studying, and I’ll explain it step by step.";

function modelDisplayName(model: string) {
  if (model === "openai/gpt-oss-20b") return "GPT OSS 20B";
  const name = model.split("/").at(-1) || model;
  return name.replace(/[-_]/g, " ").replace(/\b\w/g, character => character.toUpperCase());
}

function StudentMessage({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = content.length > 350 || content.split("\n").length > 5;
  const collapsedStyle: CSSProperties | undefined = isLong && !expanded
    ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 6, overflow: "hidden" }
    : undefined;

  return <div className="max-w-[85%] rounded-2xl bg-primary px-5 py-3 text-base leading-relaxed text-primary-foreground sm:text-lg">
    <p style={collapsedStyle} className="whitespace-pre-wrap break-words">{content}</p>
    {isLong && <button type="button" onClick={() => setExpanded(value => !value)} className="mt-2 text-sm font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">
      {expanded ? "See less" : "See more"}
    </button>}
  </div>;
}

function logAiTiming(phase: string, details: Record<string, unknown>) {
  if (process.env.NODE_ENV === "development") console.info(`[AI chat timing] ${phase}`, details);
}

export function ChatWorkspace({ initialHasGroqKey, initialModel }: { initialHasGroqKey: boolean; initialModel: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const handoffId = searchParams.get("handoff");
  const modelName = modelDisplayName(initialModel);
  const [state, setState] = useState<State>({ conversationId: null, messages: [], used: 0, remaining: 10, hasKey: initialHasGroqKey });
  const [text, setText] = useState(""); const [pending, setPending] = useState(false); const [resetting, setResetting] = useState(false); const [contextReady, setContextReady] = useState(false); const [error, setError] = useState("");
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [loaderStatus, setLoaderStatus] = useState<{ stage: AgentLoaderStage; label: string }>({ stage: "Reading", label: "Let's work through this together." });
  const sendingRef = useRef(false); const resettingRef = useRef(false); const newChatRequestedRef = useRef(false); const activeControllerRef = useRef<AbortController | null>(null);
  const contextGenerationRef = useRef(0);
  const handledActionRef = useRef<string | null>(null);
  const previouslyShownLoaderMessagesRef = useRef(new Set<string>());
  const sendMessageRef = useRef<(message: string, newChat?: boolean) => Promise<void>>(async () => {});
  const clearChatRef = useRef<() => Promise<void>>(async () => {});
  const inputRef = useRef<HTMLTextAreaElement>(null); const conversationRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const input = inputRef.current; if (!input) return; input.style.height = "auto"; input.style.height = `${Math.min(input.scrollHeight, 120)}px`; }, [text]);
  useEffect(() => { if (conversationRef.current) conversationRef.current.scrollTop = conversationRef.current.scrollHeight; }, [state.messages]);

  async function clearChat() {
    if (sendingRef.current) { newChatRequestedRef.current = true; activeControllerRef.current?.abort(); return; }
    if (resettingRef.current) return;
    contextGenerationRef.current += 1;
    resettingRef.current = true; setResetting(true); setError("");
    try {
      const response = await fetch("/api/v1/student/ai/context", { method: "DELETE" }); const body = await response.json();
      if (!response.ok || !body.data) throw new Error(body.error?.message || "Could not start a new chat.");
      setState({ ...body.data, messages: [{ id: "welcome", role: "assistant", content: welcomeMessage }] }); setContextReady(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not start a new chat."); }
    finally { resettingRef.current = false; setResetting(false); }
  }
  clearChatRef.current = clearChat;

  async function sendMessage(rawMessage: string, newChat = false) {
    const message = rawMessage.trim(); if (!message || sendingRef.current || resettingRef.current) return;
    const startedAt = performance.now(); let requestId: string | null = null; let firstByteMs: number | null = null; let firstTextMs: number | null = null; let serverTiming = "";
    sendingRef.current = true; const pendingId = `pending-${crypto.randomUUID()}`;
    setStreamingMessageId(pendingId);
    const controller = new AbortController(); activeControllerRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    const loaderSequence = tutorProgressForQuery(message, previouslyShownLoaderMessagesRef.current);
    let loaderIndex = 0;
    let loaderInterval: number | null = null;
    setLoaderStatus(loaderSequence[loaderIndex] || { stage: "Reading", label: "Let's work through this together." });
    if (loaderSequence.length > 1) loaderInterval = window.setInterval(() => {
      loaderIndex = (loaderIndex + 1) % loaderSequence.length;
      setLoaderStatus(loaderSequence[loaderIndex]);
    }, 2200);
    setPending(true); setError(""); setText(""); setContextReady(true);
    setState(current => ({ ...current, conversationId: newChat ? null : current.conversationId, messages: [...(newChat ? [] : current.messages), { id: crypto.randomUUID(), role: "user", content: message }, { id: pendingId, role: "assistant", content: "" }] }));
    try {
      const response = await fetch("/api/v1/student/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, conversationId: newChat ? undefined : state.conversationId || undefined, newChat }), signal: controller.signal });
      const headersAt = performance.now(); requestId = response.headers.get("X-AI-Request-Id"); serverTiming = response.headers.get("Server-Timing") || "";
      if (!response.ok) { const body = await response.json(); logAiTiming("chat request rejected", { requestId, status: response.status, headersMs: Math.round((headersAt - startedAt) * 10) / 10, totalMs: Math.round((performance.now() - startedAt) * 10) / 10, serverTiming }); throw new Error(body.error?.message || "Could not send your question."); }
      const conversationId = response.headers.get("X-Chat-Context"); const reader = response.body?.getReader(); if (!reader) throw new Error("Chat returned no response."); const decoder = new TextDecoder(); let buffer = "";
      for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        if (firstByteMs === null) { firstByteMs = Math.round((performance.now() - startedAt) * 10) / 10; logAiTiming("chat first byte", { requestId, firstByteMs, serverTiming }); }
        buffer += decoder.decode(chunk.value, { stream: true }); const rows = buffer.split("\n"); buffer = rows.pop() || "";
        for (const row of rows) if (row) {
          const part = JSON.parse(row); if (part.error) throw new Error(part.error);
          if (part.token && loaderInterval !== null) { window.clearInterval(loaderInterval); loaderInterval = null; }
          if (part.token && firstTextMs === null) { firstTextMs = Math.round((performance.now() - startedAt) * 10) / 10; logAiTiming("chat first text", { requestId, firstByteMs, firstTextMs, serverTiming }); }
          setState(current => ({ ...current, conversationId, messages: current.messages.map(item => item.id === pendingId ? { ...item, content: item.content + (part.token || "") } : item) }));
        }
      }
      logAiTiming("chat complete", { requestId, status: response.status, headersMs: Math.round((headersAt - startedAt) * 10) / 10, firstByteMs, firstTextMs, totalMs: Math.round((performance.now() - startedAt) * 10) / 10, serverTiming });
      setState(current => ({ ...current, used: current.hasKey ? current.used : Math.min(10, current.used + 1), remaining: current.hasKey ? current.remaining : Math.max(0, current.remaining - 1), messages: current.messages.filter(item => item.id !== pendingId || item.content) }));
    } catch (failure) {
      const resetWasRequested = newChatRequestedRef.current;
      logAiTiming("chat request failed", { requestId, firstByteMs, firstTextMs, totalMs: Math.round((performance.now() - startedAt) * 10) / 10, serverTiming, abortedForNewChat: resetWasRequested });
      if (!resetWasRequested) {
        const message = failure instanceof DOMException && failure.name === "AbortError" ? "The tutor took too long to respond. Please retry your question." : failure instanceof Error ? failure.message : "Chat is temporarily unavailable.";
        setError(message);
      }
      setState(current => ({ ...current, messages: current.messages.filter(item => item.id !== pendingId) }));
    } finally {
      window.clearTimeout(timeout); if (loaderInterval !== null) window.clearInterval(loaderInterval); activeControllerRef.current = null; sendingRef.current = false; setPending(false); setStreamingMessageId(null);
      const shouldStartNew = newChatRequestedRef.current; newChatRequestedRef.current = false;
      if (shouldStartNew) void clearChatRef.current();
    }
  }
  sendMessageRef.current = sendMessage;

  useEffect(() => {
    // A unique query id makes a practice handoff observable even if Next.js
    // restores a cached chat page instead of mounting it again.
    if (pathname !== "/chat") { handledActionRef.current = null; return; }
    const actionId = handoffId ? `handoff:${handoffId}` : pathname;
    if (handledActionRef.current === actionId) return;

    const storedHandoff = sessionStorage.getItem("nsct-ai-chat-handoff");
    let handoff: { id: string; message: string } | null = null;
    if (storedHandoff && handoffId) {
      try {
        const parsed = JSON.parse(storedHandoff);
        if (parsed?.id === handoffId && typeof parsed.message === "string") handoff = parsed;
      } catch { /* Ignore an invalid or stale one-time handoff. */ }
    }
    const startNew = sessionStorage.getItem("nsct-ai-start-new") === "1";
    if (handoff) {
      handledActionRef.current = actionId;
      sessionStorage.removeItem("nsct-ai-chat-handoff"); sessionStorage.removeItem("nsct-ai-start-new");
      contextGenerationRef.current += 1;
      setState(current => ({ ...current, conversationId: null, messages: [] }));
      void sendMessageRef.current(handoff.message.slice(0, 4000), true);
      return;
    }
    if (startNew && !handoffId) { handledActionRef.current = actionId; sessionStorage.removeItem("nsct-ai-start-new"); void clearChatRef.current(); return; }

    let active = true; const generation = contextGenerationRef.current; const startedAt = performance.now();
    fetch("/api/v1/student/ai/context", { cache: "no-store" }).then(async response => {
      const headersAt = performance.now(); const body = await response.json();
      logAiTiming("context request", { requestId: body.meta?.requestId ?? body.error?.requestId ?? null, status: response.status, headersMs: Math.round((headersAt - startedAt) * 10) / 10, totalMs: Math.round((performance.now() - startedAt) * 10) / 10 });
      if (!response.ok || !body.data) throw new Error(body.error?.message || "Could not load your chat.");
      if (active && generation === contextGenerationRef.current) { setState(current => ({ ...current, ...body.data, messages: body.data.messages.length ? body.data.messages : [{ id: "welcome", role: "assistant", content: welcomeMessage }] })); setContextReady(true); }
    }).catch(failure => { logAiTiming("context request failed", { totalMs: Math.round((performance.now() - startedAt) * 10) / 10, errorType: failure instanceof Error ? failure.name : typeof failure }); if (active && generation === contextGenerationRef.current) setError("Could not load your chat. Refresh this page to retry."); });
    return () => { active = false; };
  }, [pathname, handoffId]);

  useEffect(() => { const startNew = () => { void clearChatRef.current(); }; window.addEventListener("nsct-chat-new", startNew); return () => window.removeEventListener("nsct-chat-new", startNew); }, []);

  function send(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void sendMessage(text); }
  const blocked = contextReady && state.remaining <= 0 && !state.hasKey;
  return <section className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background" aria-label="Study chatbot">
    <div ref={conversationRef} className="chat-conversation flex-1 space-y-6 overflow-y-auto px-5 pt-8 sm:px-7 sm:pt-10" aria-live="polite" aria-relevant="additions text">
      {!contextReady && <p className="text-sm text-muted-foreground">Loading your chat…</p>}
      {state.messages.map(message => <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>{message.id === streamingMessageId && !message.content ? <AgentLoader stage={loaderStatus.stage} label={loaderStatus.label} className="!min-h-0 !px-0" /> : message.role === "user" ? <StudentMessage content={message.content} /> : <div className="max-w-[90%] min-w-0 px-0 sm:max-w-[85%]"><TutorAnswer content={message.content} />{message.id !== "welcome" && message.id !== streamingMessageId && <AnswerActions answer={message.content} onPreparePrompt={prompt => { setText(prompt); inputRef.current?.focus(); }} />}</div>}</div>)}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {blocked && <div role="status" className="rounded-surface border bg-card p-4"><p className="font-medium">You’ve used your 10 free questions.</p><p className="mt-1 text-sm text-muted-foreground">Add and verify your Groq API key to continue this chat.</p><Link className={`${buttonVariants()} mt-3`} href="/settings#groq-key">Add Groq API key</Link></div>}
    </div>
    <form onSubmit={send} className="mx-4 mb-4 mt-2 flex shrink-0 items-end gap-2 rounded-2xl border border-foreground/70 bg-card px-3 py-3 shadow-subtle sm:mx-7 sm:mb-6 sm:gap-3 sm:px-5"><label className="sr-only" htmlFor="chat-message">Your message</label><textarea ref={inputRef} id="chat-message" value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} maxLength={4000} rows={1} placeholder={!contextReady ? "Loading your chat…" : blocked ? "Add your Groq key to continue" : "Ask a study question…"} disabled={!contextReady || pending || resetting || blocked} className="chat-input-scrollbar max-h-[120px] min-h-11 min-w-0 flex-1 resize-none overflow-y-hidden bg-transparent py-2 text-base leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-0 sm:text-lg"/><Select value={initialModel} onValueChange={() => {}}><SelectTrigger aria-label={`AI model: ${modelName}`} className="h-9 w-36 min-w-0 max-w-36 shrink border-0 bg-transparent px-2 text-xs"><SelectValue className="min-w-0 truncate">{modelName}</SelectValue></SelectTrigger><SelectContent align="end" className="min-w-52"><SelectItem value={initialModel}>{modelName}</SelectItem><SelectSeparator/><SelectItem value="more-models" disabled>More models coming soon</SelectItem></SelectContent></Select><span className="hidden shrink-0 self-center text-xs tabular-nums text-muted-foreground sm:inline">{text.length}/4000</span><Button type="submit" aria-label="Send message" disabled={!text.trim() || !contextReady || pending || resetting || blocked} className="size-11 shrink-0 rounded-full"><Send className="size-5" aria-hidden="true"/><span className="sr-only">Send</span></Button></form>
  </section>;
}
