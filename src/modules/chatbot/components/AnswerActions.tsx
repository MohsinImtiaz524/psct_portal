"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, Ellipsis, Share2, ThumbsDown, ThumbsUp, Volume2, VolumeX } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { tutorDiagramsAsText } from "../tutor-diagram";

type Feedback = "up" | "down" | null;

function plainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, "Code block.")
    .replace(/\\\[([\s\S]*?)\\\]/g, "$1")
    .replace(/\\\((.*?)\\\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_>#~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fallbackCopy(text: string) {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Clipboard access is unavailable.");
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return; }
    catch { fallbackCopy(text); return; }
  }
  fallbackCopy(text);
}

export function AnswerActions({ answer, onPreparePrompt }: { answer: string; onPreparePrompt: (prompt: string) => void }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState("");
  const copyTimerRef = useRef<number | null>(null);
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function copyAnswer() {
    try {
      await copyText(tutorDiagramsAsText(answer));
      setCopied(true);
      setStatus("Answer copied.");
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch { setStatus("Could not copy the answer."); }
  }

  function rateAnswer(value: Exclude<Feedback, null>) {
    setFeedback(current => current === value ? null : value);
    setStatus(value === "up" ? "Marked helpful for this chat." : "Marked not helpful for this chat.");
  }

  function toggleReadAloud() {
    if (!speechSupported) { setStatus("Read aloud is not available in this browser."); return; }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      setStatus("Read aloud stopped.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(plainText(tutorDiagramsAsText(answer)));
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setStatus("Read aloud could not finish."); };
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
    setStatus("Reading the answer aloud.");
  }

  async function shareAnswer() {
    try {
      const text = tutorDiagramsAsText(answer);
      if (navigator.share) {
        await navigator.share({ title: "Study tutor answer", text });
        setStatus("Answer shared.");
      } else {
        await copyText(text);
        setStatus("Sharing is unavailable here; the answer was copied instead.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("Could not share the answer.");
    }
  }

  function preparePrompt(instruction: string) {
    onPreparePrompt(`${instruction}\n\n${tutorDiagramsAsText(answer)}`.slice(0, 4000));
    setStatus("Follow-up is ready in the message box.");
  }

  const actionClass = "flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-primary/10 aria-pressed:text-primary";

  return <div className="mt-2 flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Answer actions">
    <button type="button" onClick={() => void copyAnswer()} className={actionClass} aria-label="Copy answer" title={copied ? "Copied" : "Copy answer"}>{copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}</button>
    <button type="button" onClick={() => rateAnswer("up")} className={actionClass} aria-label="Mark answer helpful" aria-pressed={feedback === "up"} title="Helpful"><ThumbsUp className="size-4" aria-hidden="true" /></button>
    <button type="button" onClick={() => rateAnswer("down")} className={actionClass} aria-label="Mark answer not helpful" aria-pressed={feedback === "down"} title="Not helpful"><ThumbsDown className="size-4" aria-hidden="true" /></button>
    <button type="button" onClick={toggleReadAloud} className={actionClass} aria-label={speaking ? "Stop reading answer" : "Read answer aloud"} aria-pressed={speaking} title={speaking ? "Stop reading" : "Read aloud"}>{speaking ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}</button>
    <button type="button" onClick={() => void shareAnswer()} className={actionClass} aria-label="Share answer" title="Share answer"><Share2 className="size-4" aria-hidden="true" /></button>
    <button type="button" onClick={() => preparePrompt("Turn this answer into a concise revision note with the key idea and important terms:")} className={actionClass} aria-label="Make a study note from this answer" title="Make a study note"><BookOpen className="size-4" aria-hidden="true" /></button>
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="More answer actions" title="More" className={actionClass}><Ellipsis className="size-4" aria-hidden="true" /></DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuItem onClick={() => preparePrompt("Explain this answer in simpler words:")}>Explain more simply</DropdownMenuItem>
        <DropdownMenuItem onClick={() => preparePrompt("Give me one new example that applies this answer:")}>Give me an example</DropdownMenuItem>
        <DropdownMenuItem onClick={() => void copyText(tutorDiagramsAsText(answer)).then(() => setStatus("Answer copied as Markdown.")).catch(() => setStatus("Could not copy the answer."))}>Copy as Markdown</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <span role="status" aria-live="polite" className="sr-only">{status}</span>
  </div>;
}
