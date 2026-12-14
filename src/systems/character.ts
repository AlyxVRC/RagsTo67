import type { SkillKey, SkillLevels } from "./skills";

export type TraitId = "disciplined" | "bookworm" | "workaholic" | "lazy";
export type QualificationId = "computer-science";

type TraitProfile = {
  name: string;
  description: string;
  needs: string;
  wants: string;
  studyInterest: number;
  activityPreferences: Partial<Record<string, number>>;
  startingSkills: Partial<Record<SkillKey, number>>;
};

export const traitInfo: Record<TraitId, TraitProfile> = {
  disciplined: {
    name: "Disciplined",
    description: "Likes structure, consistency and following through.",
    needs: "Routine, clear goals and a sense of progress.",
    wants: "Keep a schedule, improve skills and finish planned tasks.",
    studyInterest: 12,
    activityPreferences: { study: 14, workout: 12, work: 5 },
    startingSkills: { discipline: 7, fitness: 3, communication: 1, cooking: -1 }
  },
  bookworm: {
    name: "Bookworm",
    description: "Naturally curious and happiest when learning something.",
    needs: "Mental stimulation, discovery and time to learn.",
    wants: "Study, build knowledge and explore interesting ideas.",
    studyInterest: 28,
    activityPreferences: { study: 28, movie: 4 },
    startingSkills: { accounting: 7, business: 4, communication: 2, fitness: -2 }
  },
  workaholic: {
    name: "Workaholic",
    description: "Gets satisfaction from achievement and professional progress.",
    needs: "Purpose, responsibility and recognition for effort.",
    wants: "Work hard, earn more and advance a career.",
    studyInterest: 0,
    activityPreferences: { work: 28, study: 5 },
    startingSkills: { business: 7, accounting: 4, communication: 3, cooking: -2 }
  },
  lazy: {
    name: "Lazy",
    description: "Prefers an easy pace and avoids unnecessary effort.",
    needs: "Comfort, downtime and low-pressure routines.",
    wants: "Relax, enjoy entertainment and conserve energy.",
    studyInterest: -22,
    activityPreferences: { movie: 24, sleep: 12, study: -18, workout: -12, work: -8 },
    startingSkills: { fitness: -7, discipline: -5, accounting: -2, cooking: 2 }
  }
};

const baseStartingSkills: SkillLevels = { discipline: 8, accounting: 0, cooking: 5, fitness: 10, business: 0, communication: 5 };

export function startingSkillLevels(traits: TraitId[]): SkillLevels {
  const levels = { ...baseStartingSkills };
  for (const trait of traits) {
    for (const [key, adjustment] of Object.entries(traitInfo[trait].startingSkills) as [SkillKey, number][]) {
      levels[key] = Math.max(0, Math.min(100, levels[key] + adjustment));
    }
  }
  return levels;
}

const qualificationLinks: Partial<Record<QualificationId, Partial<Record<string, number>>>> = {
  "computer-science": { "business-management": 0.1 }
};

const courseSkillLinks: Record<string, SkillKey[]> = {
  "business-management": ["business", "accounting"]
};

export function activityInterest(actionId: string, traits: TraitId[]): number {
  return traits.reduce((total, trait) => total + (traitInfo[trait].activityPreferences[actionId] ?? 0), 0);
}

export function learningMultiplier(courseId: string, traits: TraitId[], qualifications: QualificationId[], skills: SkillLevels): number {
  const skillBonus = (courseSkillLinks[courseId] ?? []).reduce((total, key) => total + Math.min(40, skills[key]) / 400, 0);
  const qualificationBonus = qualifications.reduce((total, qualification) => total + (qualificationLinks[qualification]?.[courseId] ?? 0), 0);
  const traitBonus = traits.reduce((total, trait) => total + (trait === "bookworm" ? 0.08 : trait === "disciplined" ? 0.04 : 0), 0);
  return 1 + Math.min(0.25, skillBonus + qualificationBonus + traitBonus);
}
