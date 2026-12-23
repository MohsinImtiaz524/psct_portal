import { z } from "zod";
import type {
  AttemptKind,
  AttemptStatus,
  IncidentOutcome,
  Option,
  PracticeMode,
  SignalType,
} from "@/generated/prisma/client";

export const OPTION_VALUES = ["A", "B", "C", "D"] as const;

export const SIGNAL_TYPES = [
  "HIDDEN",
  "FULLSCREEN_EXIT",
  "FOCUS_LOSS",
  "PAGE_HIDE",
] as const satisfies readonly SignalType[];

export const leaseClaimSchema = z.object({
  ownerInstanceId: z.string().trim().min(8).max(128),
});

export const saveAnswersSchema = z.object({
  expectedRevision: z.number().int().min(0),
  leaseToken: z.string().trim().min(16).max(256),
  items: z
    .array(
      z.object({
        attemptItemId: z.string().uuid(),
        selectedOption: z.enum(OPTION_VALUES).nullable(),
        flagged: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(100),
});

export const finalizeAttemptSchema = z.object({
  leaseToken: z.string().trim().min(16).max(256),
  idempotencyKey: z.string().trim().min(8).max(128),
  items: z
    .array(
      z.object({
        attemptItemId: z.string().uuid(),
        selectedOption: z.enum(OPTION_VALUES).nullable(),
        flagged: z.boolean().optional(),
      }),
    )
    .max(100)
    .optional(),
});

export const reportIncidentSchema = z.object({
  leaseToken: z.string().trim().min(16).max(256),
  incidentId: z.string().trim().min(4).max(128),
  signalType: z.enum(SIGNAL_TYPES),
  clientObservedAt: z.string().datetime().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type LeaseClaimInput = z.infer<typeof leaseClaimSchema>;
export type SaveAnswersInput = z.infer<typeof saveAnswersSchema>;
export type FinalizeAttemptInput = z.infer<typeof finalizeAttemptSchema>;
export type ReportIncidentInput = z.infer<typeof reportIncidentSchema>;

export interface AssessmentItemDTO {
  id: string;
  position: number;
  questionId: string;
  subjectIdAtStart: string;
  topicIdAtStart: string | null;
  stem: string;
  codeLanguage: string | null;
  codeText: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionOrder: Option[];
  selectedOption: Option | null;
  flagged: boolean;
  answerUpdatedAt: string | null;
}

export interface AssessmentAttemptDTO {
  id: string;
  kind: AttemptKind;
  status: AttemptStatus;
  practiceSubjectId: string | null;
  topicId: string | null;
  mode: PracticeMode | null;
  mockTestId: string | null;
  startedAt: string;
  expiresAt: string | null;
  finalizedAt: string | null;
  answerRevision: number;
  assignedCount: number;
  policyVersion: string;
  terminationReason: string | null;
  items: AssessmentItemDTO[];
}

export interface LeaseStateDTO {
  attemptId: string;
  leaseToken: string;
  generation: number;
  expiresAt: string;
}

export interface SaveAnswersResultDTO {
  attemptId: string;
  answerRevision: number;
  savedCount: number;
  lastActivityAt: string;
}

export interface FinalizeAttemptResultDTO {
  attemptId: string;
  status: AttemptStatus;
  finalizedAt: string;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  assignedCount: number;
  durationSeconds: number;
  streakDayEarned: boolean;
  arena?: {
    xpEarned: number;
    badges: string[];
    quests: string[];
  };
}

export interface IncidentReportResultDTO {
  eventId: string;
  outcome: IncidentOutcome;
  attemptStatus: AttemptStatus;
  terminated: boolean;
}
