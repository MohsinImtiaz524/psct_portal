import { karachiDateKey, karachiIsoWeekday } from "./time";

export interface BossBattleDefinition {
  id: string;
  name: string;
  subjectArea: string;
  questionCount: number;
  bonusXp: number;
}

export const FRIDAY_BOSS_BATTLES: readonly BossBattleDefinition[] = [
  {
    id: "deadlock-dragon",
    name: "Deadlock Dragon",
    subjectArea: "Operating Systems",
    questionCount: 15,
    bonusXp: 50,
  },
  {
    id: "null-pointer",
    name: "Null Pointer",
    subjectArea: "Programming",
    questionCount: 15,
    bonusXp: 50,
  },
  {
    id: "tangled-join",
    name: "Tangled Join",
    subjectArea: "Databases",
    questionCount: 15,
    bonusXp: 50,
  },
] as const;

export const CAMPUS_CUP_RULES = {
  minParticipantsPerCampus: 5,
} as const;

/** Returns true when `date` falls on a Friday in Pakistan time (`Asia/Karachi`). */
export function isFridayInKarachi(date: Date = new Date()): boolean {
  return karachiIsoWeekday(karachiDateKey(date)) === 5;
}

/** Deterministically selects the weekly Friday Boss Battle from its week index. */
export function getBossForWeek(weekNumber: number): BossBattleDefinition {
  const safeIndex = Math.abs(Math.floor(weekNumber)) % FRIDAY_BOSS_BATTLES.length;
  return FRIDAY_BOSS_BATTLES[safeIndex];
}

export interface CampusParticipationInput {
  universityId: string;
  universityName: string;
  /** Readiness score improvements for each participating student this month. */
  studentImprovements: number[];
}

export interface CampusCupStanding {
  rank: number;
  universityId: string;
  universityName: string;
  participantCount: number;
  averageImprovement: number;
}

/**
 * Ranks universities for the monthly Campus Cup by average readiness improvement.
 * Campuses below `minParticipants` are excluded so small cohorts stay fair.
 */
export function rankCampusCup(
  campuses: CampusParticipationInput[],
  minParticipants: number = CAMPUS_CUP_RULES.minParticipantsPerCampus,
): CampusCupStanding[] {
  const eligible = campuses
    .filter((c) => c.studentImprovements.length >= minParticipants)
    .map((c) => {
      const avg =
        c.studentImprovements.reduce((sum, v) => sum + v, 0) /
        c.studentImprovements.length;
      return {
        universityId: c.universityId,
        universityName: c.universityName,
        participantCount: c.studentImprovements.length,
        averageImprovement: Math.round(avg * 10) / 10,
      };
    })
    .sort((a, b) => {
      if (b.averageImprovement !== a.averageImprovement) {
        return b.averageImprovement - a.averageImprovement;
      }
      return a.universityName.localeCompare(b.universityName);
    });

  return eligible.map((c, idx) => ({ rank: idx + 1, ...c }));
}
