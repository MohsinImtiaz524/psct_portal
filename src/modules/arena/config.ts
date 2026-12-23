/**
 * Single source of truth for all Learning Arena numbers, weights, thresholds,
 * and rules. Update values here rather than hardcoding them in services or UI.
 */
export const ARENA_CONFIG = {
  timezone: "Asia/Karachi" as const,
  weekStartsOn: 1 as const, // 1 = Monday

  xp: {
    firstAttemptCorrect: 10,
    mistakeFixedAfter24h: 6,
    otherAnswer: 0,
    topicSetCompleted: 30,
    topicSetMinQuestions: 10,
    topicMastered: 100,
    mockCompleted: 75,
    mockMinAttemptedShare: 0.8,
    sevenDayStreakBonus: 100,
    mistakeFixCooldownHours: 24,
  },

  topicMastery: {
    minDistinctQuestions: 30,
    minAccuracyShare: 0.85,
    reattemptCooldownHours: 24,
  },

  dailyRun: {
    newQuestionsTarget: 15,
    newQuestionsBonusXp: 40,
    fixMistakesTarget: 5,
    fixMistakesMinAgeHours: 24,
    fixMistakesFallbackCorrectTarget: 10,
    fixMistakesBonusXp: 30,
    topicSetBonusXp: 60,
    allThreeBonusXp: 25,
  },

  streaks: {
    minQuestionsPerDay: 10,
    shieldIntervalDays: 7,
    maxShields: 2,
    restDaysPerWeek: 1,
  },

  readiness: {
    weights: {
      coverage: 0.25,
      accuracy: 0.3,
      mocks: 0.3,
      retention: 0.15,
    },
    coverageMinTopicQuestions: 10,
    accuracyWindowSize: 100,
    mocksWindowSize: 3,
    retentionWindowSize: 50,
    retentionCooldownHours: 24,
    bands: [
      { min: 0, max: 39, label: "Warming Up" },
      { min: 40, max: 59, label: "Building" },
      { min: 60, max: 79, label: "Strong" },
      { min: 80, max: 100, label: "Exam Ready" },
    ] as const,
  },

  badges: {
    firstFlameMinQuestions: 10,
    sharpMindStreak: 20,
    unstoppableStreakDays: 7,
    examConquerorMinPercent: 90,
    comebackHeroFixedCount: 10,
    phoenixMinGainPoints: 20,
  },

  spark: {
    colors: ["amber", "teal", "violet", "lime"] as const,
    maxNameLength: 24,
  },

  welcome: {
    mixedQuestionCount: 10,
  },
} as const;

export type SparkColor = (typeof ARENA_CONFIG.spark.colors)[number];
