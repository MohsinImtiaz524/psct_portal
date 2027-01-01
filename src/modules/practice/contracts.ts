import { z } from "zod";
import type { AttemptStatus, Option, Outcome, PracticeMode } from "@/generated/prisma/client";

export const EXERCISE_SIZE = 10;

export const exerciseScopeSchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.string().uuid().optional(),
});

export const startPracticeSchema = exerciseScopeSchema.extend({
  mode: z.enum(["SEQUENTIAL", "RANDOM"]).default("SEQUENTIAL"),
  mistakeRevision: z.boolean().default(false),
  exercise: z.object({
    number: z.number().int().positive(),
    key: z.string().regex(/^[0-9a-f]{64}$/),
  }).optional(),
});

export type ExerciseScope = z.infer<typeof exerciseScopeSchema>;
export type StartPracticeInput = z.infer<typeof startPracticeSchema>;

export type ExerciseResult = {
  attemptId: string;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
};

export type PracticeExerciseList = {
  exercises: {
    number: number;
    key: string;
    available: boolean;
    activeAttemptId: string | null;
    latestResult: ExerciseResult | null;
  }[];
};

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
  exerciseNumber: number | null;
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
