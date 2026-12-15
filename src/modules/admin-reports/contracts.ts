export interface AdminOverviewDTO {
  totalStudents: number;
  activeSubjects: number;
  publishedQuestions: number;
  completedPracticeAttempts: number;
  overallAccuracyPercent: number | null;
}

export interface AdminStudentReportRowDTO {
  studentId: string;
  name: string;
  email: string;
  status: string;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  accuracyPercent: number | null;
}

export interface AdminStudentReportsPageDTO {
  items: AdminStudentReportRowDTO[];
  total: number;
  page: number;
  limit: number;
}
