import { NextResponse } from "next/server";
import { currentPrincipal } from "@/modules/auth/server/principal";
import { getDb } from "@/lib/server/db";
import { isArenaEnabled } from "@/modules/arena/flag";
import { karachiDateKey } from "@/modules/arena/time";
import { ARENA_BADGES } from "@/modules/arena/badges";
import { calculateReadinessScore } from "@/modules/arena/readiness";
import { getOrInitArenaState } from "@/modules/arena/server";

export async function GET() {
  if (!isArenaEnabled()) {
    return NextResponse.json({ data: { enabled: false } });
  }

  const principal = await currentPrincipal();
  if (!principal) {
    return NextResponse.json({ error: { message: "Sign in required." } }, { status: 401 });
  }

  const studentId = principal.id;
  if (principal.role !== "STUDENT") {
    return NextResponse.json({ error: { message: "Arena is available to students." } }, { status: 403 });
  }
  const db = getDb();
  const todayKey = karachiDateKey();

  const [state, daily, earnedBadges, recentXp, totalTopicsCount, progressRows, mockResults] = await Promise.all([
    getOrInitArenaState(studentId),
    db.arenaDailyProgress.findUnique({
      where: { studentId_activityDate: { studentId, activityDate: todayKey } },
    }),
    db.arenaBadgeAward.findMany({
      where: { studentId },
      select: { badgeCode: true, awardedAt: true },
    }),
    db.arenaXpAward.findMany({
      where: { studentId, activityDate: todayKey },
      orderBy: { awardedAt: "desc" },
      take: 20,
      select: { xp: true, eventType: true, awardedAt: true },
    }),
    db.topic.count({ where: { lifecycle: "ACTIVE" } }),
    db.studentQuestionProgress.findMany({
      where: { studentId },
      select: { lastOutcome: true, timesAnswered: true, lastFinalizedAt: true, question: { select: { topicId: true, topic: { select: { name: true, subject: { select: { name: true } } } } } } },
      orderBy: { lastFinalizedAt: "desc" },
      take: 10000,
    }),
    db.attempt.findMany({
      where: { studentId, kind: "MOCK", status: "SUBMITTED" },
      select: { attemptResult_attempt: { select: { correctCount: true, assignedCount: true } }, finalizedAt: true },
      orderBy: { finalizedAt: "desc" },
      take: 3,
    }),
  ]);

  // Count topics with >= 10 attempted questions
  const topicCounts = new Map<string, number>();
  for (const row of progressRows) {
    const tid = row.question.topicId;
    if (tid) topicCounts.set(tid, (topicCounts.get(tid) ?? 0) + 1);
  }
  const topicsPracticedCount = [...topicCounts.values()].filter((c) => c >= 10).length;

  // A row with one answer is still its authoritative first attempt. Rows with
  // later answers contribute to retention only when their latest outcome is
  // known; no answer key or unreleased mock data is exposed here.
  const last100FirstAttemptCorrect = progressRows
    .filter((r) => r.timesAnswered === 1)
    .slice(0, 100)
    .map((r) => r.lastOutcome === "CORRECT");
  const last50RetentionCorrect = progressRows
    .filter((r) => r.timesAnswered > 1)
    .slice(0, 50)
    .map((r) => r.lastOutcome === "CORRECT");

  const topicSummary = new Map<string, { name: string; subject: string; correct: number; total: number }>();
  for (const row of progressRows) {
    if (!row.question.topicId || !row.question.topic) continue;
    const current = topicSummary.get(row.question.topicId) ?? {
      name: row.question.topic.name,
      subject: row.question.topic.subject.name,
      correct: 0,
      total: 0,
    };
    current.total += 1;
    if (row.lastOutcome === "CORRECT") current.correct += 1;
    topicSummary.set(row.question.topicId, current);
  }
  const topicRows = [...topicSummary.values()].filter((row) => row.total >= 3).map((row) => ({
    ...row,
    accuracy: Math.round((row.correct / row.total) * 100),
  }));
  const strongestTopic = [...topicRows].sort((a, b) => b.accuracy - a.accuracy || b.total - a.total)[0] ?? null;
  const weakestTopic = [...topicRows].sort((a, b) => a.accuracy - b.accuracy || a.total - b.total)[0] ?? null;

  const last3MockScores = mockResults
    .map((m) => {
      const res = m.attemptResult_attempt[0];
      if (!res || res.assignedCount <= 0) return null;
      return (res.correctCount / res.assignedCount) * 100;
    })
    .filter((v): v is number => v !== null);

  const readiness = calculateReadinessScore({
    topicsPracticedCount,
    totalTopicsCount,
    last100FirstAttemptCorrect,
    last3MockScores,
    last50RetentionCorrect,
  });

  const earnedMap = new Map(earnedBadges.map((b) => [b.badgeCode, b.awardedAt]));
  const badges = Object.values(ARENA_BADGES).map((def) => ({
    ...def,
    earned: earnedMap.has(def.code),
    awardedAt: earnedMap.get(def.code) ?? null,
  }));
  const newBadges = earnedBadges
    .filter((badge) => karachiDateKey(badge.awardedAt) === todayKey)
    .map((badge) => ({
      code: badge.badgeCode,
      name: ARENA_BADGES[badge.badgeCode].name,
      description: ARENA_BADGES[badge.badgeCode].description,
    }));

  return NextResponse.json({
    data: {
      enabled: true,
      todayKey,
      state,
      daily: daily ?? {
        activityDate: todayKey,
        answeredCount: 0,
        newAnsweredCount: 0,
        correctCount: 0,
        mistakesFixedCount: 0,
        topicSetCompleted: false,
        useFallbackNewQuest: false,
        useFallbackFixQuest: false,
        streakCounted: false,
      },
      readiness,
      recentXp: recentXp.map((award) => ({ xp: award.xp, eventType: award.eventType })),
      newBadges,
      topics: {
        strongest: strongestTopic,
        weakest: weakestTopic,
      },
      badges,
    },
  });
}
