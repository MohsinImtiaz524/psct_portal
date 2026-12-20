import { z } from "zod";
import type { AttemptStatus, Option, Outcome, PracticeMode } from "@/generated/prisma/client";

export const startPracticeSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().optional(),
  mode: z.enum(["SEQUENTIAL", "RANDOM"]).default("SEQUENTIAL"),
  mistakeRevision: z.boolean().default(false),
});

export type StartPracticeInput = z.infer<typeof startPracticeSchema>;

export interface StartPracticeResultDTO {
  attemptId: string;
  resumed: boolean;
}

export interface PracticeReviewItemDTO {
  id: string;
  position: number;
  questionId: string;
  stem: string;
  codeLanguage: string | null;
  codeText: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  selectedOption: Option | null;
  correctOption: Option;
  outcome: Outcome;
  explanation: string;
}

export interface PracticeReviewDTO {
  attemptId: string;
  subjectId: string | null;
  mode: PracticeMode | null;
  status: AttemptStatus;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  assignedCount: number;
  durationSeconds: number;
  finalizedAt: string;
  items: PracticeReviewItemDTO[];
}
