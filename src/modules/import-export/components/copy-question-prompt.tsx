"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { AcademicRow, PageResult } from "@/modules/taxonomy/contracts";

export function CopyQuestionPrompt({ subjectId }: { subjectId: string }) {
  const [status, setStatus] = useState("");
  async function copyPrompt() {
    setStatus("Loading subject topics...");
    try {
      const subject = await apiRequest<{ id: string; code: string; name: string }>(`/api/v1/admin/subjects/${subjectId}`);
      const first = await apiRequest<PageResult<AcademicRow>>(`/api/v1/admin/subjects/${subjectId}/topics?lifecycle=ACTIVE&page=1&limit=100`);
      const topics = [...first.items];
      for (let page = 2; topics.length < first.total; page++) {
        const result = await apiRequest<PageResult<AcademicRow>>(`/api/v1/admin/subjects/${subjectId}/topics?lifecycle=ACTIVE&page=${page}&limit=100`);
        topics.push(...result.items);
      }
      const topicList = topics.map(topic => `- ${topic.code}: ${topic.name}`).join("\n");
      const prompt = `Generate 10 original multiple-choice practice questions for each topic listed below.\n\nSubject: ${subject.name} (${subject.code})\nUse only these active topics and copy each topic code exactly:\n${topicList || "(No active topics are currently configured.)"}\n\nReturn only valid JSON, with no Markdown fences or extra text. Use this exact envelope:\n{\n  "schemaVersion": 1,\n  "dataset": "PRACTICE_QUESTIONS",\n  "rows": [\n    {\n      "sourceNamespace": "ai_generated",\n      "externalId": "${subject.code.toLowerCase()}-topiccode-001",\n      "topicCode": "EXACT_TOPIC_CODE_FROM_LIST",\n      "visibility": "PRACTICE",\n      "stem": "Question text",\n      "optionA": "First option",\n      "optionB": "Second option",\n      "optionC": "Third option",\n      "optionD": "Fourth option",\n      "correctOption": "A",\n      "explanation": "Explain why the correct answer is right.",\n      "difficulty": "EASY",\n      "sourceLabel": "AI-generated original question",\n      "codeLanguage": "",\n      "codeText": "",\n      "rationaleA": "",\n      "rationaleB": "",\n      "rationaleC": "",\n      "rationaleD": "",\n      "cognitiveLevel": "",\n      "graduateAttribute": "",\n      "competency": ""\n    }\n  ]\n}\n\nRequirements:\n- Generate exactly 10 questions per listed topic. Use only the listed topic codes.\n- Give every row a unique externalId containing the topic code and a sequence number.\n- Write accurate, clear questions with four distinct options and exactly one correct answer.\n- correctOption must be A, B, C, or D. difficulty must be EASY, MEDIUM, or HARD.\n- Include a useful explanation. Never invent official citations, sources, or endorsements.\n- Put any code snippet in codeText and its language in codeLanguage; otherwise use empty strings.\n- Keep all optional fields present as empty strings when unused. Do not add fields.\n- Return at most 1,000 rows. If the total exceeds 1,000, return separate valid JSON files with at most 1,000 rows each.\n- The subject is selected separately in the portal when importing. This JSON must use the exact schemaVersion and dataset shown above.`;
      await navigator.clipboard.writeText(prompt);
      setStatus(`Prompt copied with ${topics.length} active topics.`);
    } catch (error) {
      setStatus(error instanceof Error ? `Could not copy prompt: ${error.message}` : "Could not copy prompt.");
    }
  }
  return <div className="flex items-center gap-2"><Button type="button" variant="outline" onClick={() => void copyPrompt()}>Copy AI question prompt</Button>{status && <span role="status" className="text-sm text-muted-foreground">{status}</span>}</div>;
}
