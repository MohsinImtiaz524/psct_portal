export interface StudentHistoryItemDTO {
  attemptId: string;
  subjectId: string | null;
  subjectName: string;
  mode: string | null;
  status: string;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  assignedCount: number;
  durationSeconds: number;
  finalizedAt: string;
}

export interface StudentHistoryPageDTO {
  items: StudentHistoryItemDTO[];
  total: number;
  page: number;
  limit: number;
}

export interface StudentSubjectAccuracyDTO {
  subjectId: string;
  subjectName: string;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  assignedCount: number;
  accuracyPercent: number | null;
}

export interface StudentAnalyticsDTO {
  totalAttempts: number;
  totalAssigned: number;
  totalCorrect: number;
  totalIncorrect: number;
  totalSkipped: number;
  overallAccuracyPercent: number | null;
  bySubject: StudentSubjectAccuracyDTO[];
}

export interface StudentStreakDTO {
  currentStreak: number;
  bestStreak: number;
  todayQualified: boolean;
  qualifyingQuestionsToday: number;
  week: { date: string; weekday: string; earned: boolean; isToday: boolean }[];
}
