import { ARENA_CONFIG } from "./config";

export type ReadinessBandLabel = (typeof ARENA_CONFIG.readiness.bands)[number]["label"];

export interface ReadinessPartResult {
  score: number;
  hasData: boolean;
  unlockHint: string | null;
}

export interface ReadinessScoreResult {
  total: number;
  band: ReadinessBandLabel;
  coverage: ReadinessPartResult;
  accuracy: ReadinessPartResult;
  mocks: ReadinessPartResult;
  retention: ReadinessPartResult;
}

export interface ReadinessInputs {
  /** Number of topics where student attempted >= 10 questions. */
  topicsPracticedCount: number;
  /** Total active topics in the student's scope. */
  totalTopicsCount: number;
  /** Correct flags for up to the last 100 first-ever attempts (newest first). */
  last100FirstAttemptCorrect: boolean[];
  /** Percentage scores (0..100) for up to the last 3 full mocks (newest first). */
  last3MockScores: number[];
  /** Correct flags for up to the last 50 answers given >=24h after previous attempt. */
  last50RetentionCorrect: boolean[];
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function readinessBandForScore(score: number): ReadinessBandLabel {
  const rounded = Math.round(clampPercent(score));
  const found = ARENA_CONFIG.readiness.bands.find(
    (b) => rounded >= b.min && rounded <= b.max,
  );
  return found ? found.label : "Warming Up";
}

export function computeReadinessFromParts(parts: {
  coverage: number;
  accuracy: number;
  mocks: number;
  retention: number;
}): number {
  const w = ARENA_CONFIG.readiness.weights;
  const raw =
    parts.coverage * w.coverage +
    parts.accuracy * w.accuracy +
    parts.mocks * w.mocks +
    parts.retention * w.retention;
  return Math.round(clampPercent(raw));
}

export function calculateReadinessScore(input: ReadinessInputs): ReadinessScoreResult {
  const hasCoverage = input.totalTopicsCount > 0 && input.topicsPracticedCount > 0;
  const coverageScore = hasCoverage
    ? clampPercent((input.topicsPracticedCount / input.totalTopicsCount) * 100)
    : 0;

  const firstWindow = input.last100FirstAttemptCorrect.slice(
    0,
    ARENA_CONFIG.readiness.accuracyWindowSize,
  );
  const hasAccuracy = firstWindow.length > 0;
  const accuracyScore = hasAccuracy
    ? clampPercent((firstWindow.filter(Boolean).length / firstWindow.length) * 100)
    : 0;

  const mockWindow = input.last3MockScores.slice(0, ARENA_CONFIG.readiness.mocksWindowSize);
  const hasMocks = mockWindow.length > 0;
  const mocksScore = hasMocks
    ? clampPercent(mockWindow.reduce((sum, s) => sum + clampPercent(s), 0) / mockWindow.length)
    : 0;

  const retentionWindow = input.last50RetentionCorrect.slice(
    0,
    ARENA_CONFIG.readiness.retentionWindowSize,
  );
  const hasRetention = retentionWindow.length > 0;
  const retentionScore = hasRetention
    ? clampPercent((retentionWindow.filter(Boolean).length / retentionWindow.length) * 100)
    : 0;

  const total = computeReadinessFromParts({
    coverage: coverageScore,
    accuracy: accuracyScore,
    mocks: mocksScore,
    retention: retentionScore,
  });

  return {
    total,
    band: readinessBandForScore(total),
    coverage: {
      score: Math.round(coverageScore),
      hasData: hasCoverage,
      unlockHint: hasCoverage
        ? null
        : `Attempt at least ${ARENA_CONFIG.readiness.coverageMinTopicQuestions} questions in a topic to unlock Coverage.`,
    },
    accuracy: {
      score: Math.round(accuracyScore),
      hasData: hasAccuracy,
      unlockHint: hasAccuracy ? null : "Answer new questions to unlock Accuracy.",
    },
    mocks: {
      score: Math.round(mocksScore),
      hasData: hasMocks,
      unlockHint: hasMocks ? null : "Complete a full mock exam to unlock Mocks.",
    },
    retention: {
      score: Math.round(retentionScore),
      hasData: hasRetention,
      unlockHint: hasRetention
        ? null
        : "Revisit a question 24+ hours later to unlock Retention.",
    },
  };
}
