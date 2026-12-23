export type LeagueTierId = "SPARK" | "QUEST" | "VECTOR" | "NEXUS" | "APEX" | "ZENITH";

export interface LeagueTierDefinition {
  id: LeagueTierId;
  name: string;
  title: string;
  color: string;
  arrivalReward: string;
  canDemote: boolean;
}

export const LEAGUE_TIERS: readonly LeagueTierDefinition[] = [
  {
    id: "SPARK",
    name: "Spark",
    title: "Beginner",
    color: "amber",
    arrivalReward: "Companion and profile card",
    canDemote: false,
  },
  {
    id: "QUEST",
    name: "Quest",
    title: "Explorer",
    color: "teal",
    arrivalReward: "Light trail",
    canDemote: true,
  },
  {
    id: "VECTOR",
    name: "Vector",
    title: "Challenger",
    color: "blue",
    arrivalReward: "New dashboard theme",
    canDemote: true,
  },
  {
    id: "NEXUS",
    name: "Nexus",
    title: "Achiever",
    color: "violet",
    arrivalReward: "Orbiting links",
    canDemote: true,
  },
  {
    id: "APEX",
    name: "Apex",
    title: "Expert",
    color: "crimson",
    arrivalReward: "Animated profile frame",
    canDemote: true,
  },
  {
    id: "ZENITH",
    name: "Zenith",
    title: "Elite",
    color: "gold",
    arrivalReward: "Star form",
    canDemote: true,
  },
] as const;

export const LEAGUE_RULES = {
  groupSize: 25,
  promoteCount: 5,
  demoteCount: 5,
  smallGroupPromoteShare: 0.2,
  dailyLeagueXpCap: 500,
  inactiveWeeksBeforeDrop: 4,
} as const;

export function leagueIndex(tier: LeagueTierId): number {
  return LEAGUE_TIERS.findIndex((t) => t.id === tier);
}

export function getNextLeague(tier: LeagueTierId): LeagueTierId {
  const idx = leagueIndex(tier);
  return idx >= 0 && idx < LEAGUE_TIERS.length - 1 ? LEAGUE_TIERS[idx + 1].id : tier;
}

export function getPreviousLeague(tier: LeagueTierId): LeagueTierId {
  const idx = leagueIndex(tier);
  return idx > 0 ? LEAGUE_TIERS[idx - 1].id : tier;
}

/**
 * Caps XP counted toward the weekly league leaderboard at 500 XP/day.
 * Extra XP still counts toward the student's personal total.
 */
export function applyDailyLeagueXpCap(alreadyCountedToday: number, earnedXp: number): number {
  if (earnedXp <= 0) return 0;
  const remaining = Math.max(0, LEAGUE_RULES.dailyLeagueXpCap - alreadyCountedToday);
  return Math.min(remaining, earnedXp);
}

export interface LeagueParticipant {
  studentId: string;
  nickname: string;
  weeklyLeagueXp: number;
  inactiveWeeks: number;
  isFirstWeek: boolean;
}

export type LeagueOutcomeKind = "PROMOTED" | "STAYED" | "DEMOTED" | "PAUSED" | "HALL_OF_FAME";

export interface LeagueSettlementResult {
  studentId: string;
  rank: number;
  fromTier: LeagueTierId;
  toTier: LeagueTierId;
  outcome: LeagueOutcomeKind;
}

export function settleWeeklyLeagueGroup(
  tier: LeagueTierId,
  participants: LeagueParticipant[],
): LeagueSettlementResult[] {
  const tierDef = LEAGUE_TIERS[leagueIndex(tier)];
  const sorted = [...participants].sort((a, b) => {
    if (b.weeklyLeagueXp !== a.weeklyLeagueXp) return b.weeklyLeagueXp - a.weeklyLeagueXp;
    return a.studentId.localeCompare(b.studentId);
  });

  const isSmallGroup = sorted.length < LEAGUE_RULES.groupSize;
  const promoteCutoff = isSmallGroup
    ? Math.max(1, Math.ceil(sorted.length * LEAGUE_RULES.smallGroupPromoteShare))
    : LEAGUE_RULES.promoteCount;
  const demoteCutoff = isSmallGroup ? 0 : LEAGUE_RULES.demoteCount;

  return sorted.map((p, idx) => {
    const rank = idx + 1;

    // Inactive week rule: pause instead of normal demotion; after 4 inactive weeks drop 1 tier at most
    if (p.weeklyLeagueXp === 0) {
      if (tierDef.canDemote && p.inactiveWeeks >= LEAGUE_RULES.inactiveWeeksBeforeDrop) {
        return {
          studentId: p.studentId,
          rank,
          fromTier: tier,
          toTier: getPreviousLeague(tier),
          outcome: "DEMOTED",
        };
      }
      return {
        studentId: p.studentId,
        rank,
        fromTier: tier,
        toTier: tier,
        outcome: "PAUSED",
      };
    }

    // Promotion zone
    if (rank <= promoteCutoff) {
      if (tier === "ZENITH") {
        return {
          studentId: p.studentId,
          rank,
          fromTier: tier,
          toTier: tier,
          outcome: "HALL_OF_FAME",
        };
      }
      return {
        studentId: p.studentId,
        rank,
        fromTier: tier,
        toTier: getNextLeague(tier),
        outcome: "PROMOTED",
      };
    }

    // Demotion zone (only full groups, Quest+, not week 1)
    if (
      tierDef.canDemote &&
      !p.isFirstWeek &&
      demoteCutoff > 0 &&
      rank > sorted.length - demoteCutoff
    ) {
      return {
        studentId: p.studentId,
        rank,
        fromTier: tier,
        toTier: getPreviousLeague(tier),
        outcome: "DEMOTED",
      };
    }

    return {
      studentId: p.studentId,
      rank,
      fromTier: tier,
      toTier: tier,
      outcome: "STAYED",
    };
  });
}

export interface SundayRecapSummary {
  questionsSolved: number;
  mistakesFixed: number;
  bestTopic: string | null;
  readinessGained: number;
}

export function formatNearPromotionMessage(xpNeeded: number): string {
  return `${Math.max(0, Math.round(xpNeeded))} XP to the promotion zone. Today's run could do it.`;
}

export function formatDemotionMessage(newTier: LeagueTierId): string {
  const name = LEAGUE_TIERS[leagueIndex(newTier)].name;
  return `Fresh week in ${name}. Your badges stay with you.`;
}
