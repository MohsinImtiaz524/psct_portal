import { z } from "zod";

export const tutorDiagramLanguage = "tutor-diagram";
const codeFences = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)\r?\n([\s\S]*?)(?:^ {0,3}\1[ \t]*(?=\r?$)|(?![\s\S]))/gm;

const diagramSchema = z.object({
  title: z.string().trim().min(1).max(100),
  steps: z.array(z.object({
    label: z.string().trim().min(1).max(60),
    detail: z.string().trim().min(1).max(170).optional(),
    highlight: z.boolean().optional(),
  }).strict()).min(2).max(5),
  summary: z.string().trim().min(1).max(240),
}).strict();

export type TutorDiagram = z.output<typeof diagramSchema>;

export function parseTutorDiagram(value: string): TutorDiagram | null {
  if (value.length > 3000) return null;
  try {
    const result = diagramSchema.safeParse(JSON.parse(value));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function tutorDiagramsAsText(markdown: string) {
  return markdown.replace(codeFences, (block, _fence: string, language: string, content: string) => {
    if (language.trim() !== tutorDiagramLanguage) return block;
    const diagram = parseTutorDiagram(content);
    if (!diagram) return "";
    return [
      diagram.title,
      "",
      ...diagram.steps.map((step, index) => `${index + 1}. ${step.label}${step.detail ? ` — ${step.detail}` : ""}`),
      "",
      diagram.summary,
    ].join("\n");
  });
}

export function transformTutorProse(markdown: string, transform: (prose: string) => string) {
  let result = "";
  let offset = 0;
  for (const match of markdown.matchAll(codeFences)) {
    result += transform(markdown.slice(offset, match.index)) + match[0];
    offset = match.index + match[0].length;
  }
  return result + transform(markdown.slice(offset));
}
