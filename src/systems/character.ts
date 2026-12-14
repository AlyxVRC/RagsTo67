import type { SkillKey, SkillLevels } from "./skills";

export type TraitId = "disciplined" | "bookworm" | "workaholic" | "lazy";
export type QualificationId = "computer-science";
export type NeedKey = "hunger" | "energy" | "hygiene" | "mood" | "routine" | "stimulation" | "purpose" | "comfort";
export type NeedDefinition = { label: string; description: string; decay: number };
export const needDefinitions: Record<NeedKey, NeedDefinition> = {
  hunger: { label: "Hunger", description: "Food and nourishment", decay: 0.035 },
  energy: { label: "Energy", description: "Rest and recovery", decay: 0.018 },
  hygiene: { label: "Hygiene", description: "Cleanliness and self-care", decay: 0.009 },
  mood: { label: "Mood", description: "Enjoyment and emotional wellbeing", decay: 0.006 },
  routine: { label: "Routine", description: "Structure and a predictable daily rhythm", decay: 0.012 },
  stimulation: { label: "Stimulation", description: "Mental activity, learning and discovery", decay: 0.014 },
  purpose: { label: "Purpose", description: "Meaningful work and visible progress", decay: 0.01 },
  comfort: { label: "Comfort", description: "Relaxation and low-pressure downtime", decay: 0.008 }
};
const baseNeeds: NeedKey[] = ["hunger", "energy", "hygiene", "mood"];
export function activeNeedKeys(traits: TraitId[]): NeedKey[] {
  const keys = new Set<NeedKey>(baseNeeds);
  for (const trait of traits) {
    const changes = traitInfo[trait].needChanges;
    for (const key of changes.remove ?? []) keys.delete(key);
    for (const [from, to] of Object.entries(changes.replace ?? {}) as [NeedKey, NeedKey][]) { keys.delete(from); keys.add(to); }
    for (const key of changes.add ?? []) keys.add(key);
  }
  return [...keys];
}
export function startingNeeds(traits: TraitId[]): Record<NeedKey, number> {
  const defaults: Record<NeedKey, number> = { hunger: 72, energy: 82, hygiene: 88, mood: 70, routine: 72, stimulation: 68, purpose: 70, comfort: 72 };
  return Object.fromEntries(activeNeedKeys(traits).map(key => [key, defaults[key]])) as Record<NeedKey, number>;
}

type TraitProfile = {
  name: string;
  description: string;
  needs: string;
  wants: string;
  studyInterest: number;
  activityPreferences: Partial<Record<string, number>>;
  startingSkills: Partial<Record<SkillKey, number>>;
  skillLearning: Partial<Record<SkillKey, number>>;
  needChanges: { add?: NeedKey[]; remove?: NeedKey[]; replace?: Partial<Record<NeedKey, NeedKey>> };
};

export const traitInfo: Record<TraitId, TraitProfile> = {
  disciplined: {
    name: "Disciplined",
    description: "Likes structure, consistency and following through.",
    needs: "Routine, clear goals and a sense of progress.",
    wants: "Keep a schedule, improve skills and finish planned tasks.",
    studyInterest: 12,
    activityPreferences: { study: 14, workout: 12, work: 5 },
    startingSkills: { discipline: 7, fitness: 3, communication: 1, cooking: -1 },
    skillLearning: { discipline: 0.2, fitness: 0.1, business: 0.05 },
    needChanges: { replace: { mood: "routine" } }
  },
  bookworm: {
    name: "Bookworm",
    description: "Naturally curious and happiest when learning something.",
    needs: "Mental stimulation, discovery and time to learn.",
    wants: "Study, build knowledge and explore interesting ideas.",
    studyInterest: 28,
    activityPreferences: { study: 28, movie: 4 },
    startingSkills: { accounting: 7, business: 4, communication: 2, fitness: -2 },
    skillLearning: { accounting: 0.2, business: 0.1, communication: 0.05, fitness: -0.1 },
    needChanges: { add: ["stimulation"] }
  },
  workaholic: {
    name: "Workaholic",
    description: "Gets satisfaction from achievement and professional progress.",
    needs: "Purpose, responsibility and recognition for effort.",
    wants: "Work hard, earn more and advance a career.",
    studyInterest: 0,
    activityPreferences: { work: 28, study: 5 },
    startingSkills: { business: 7, accounting: 4, communication: 3, cooking: -2 },
    skillLearning: { business: 0.2, accounting: 0.1, communication: 0.1, cooking: -0.1 },
    needChanges: { add: ["purpose"] }
  },
  lazy: {
    name: "Lazy",
    description: "Prefers an easy pace and avoids unnecessary effort.",
    needs: "Comfort, downtime and low-pressure routines.",
    wants: "Relax, enjoy entertainment and conserve energy.",
    studyInterest: -22,
    activityPreferences: { movie: 24, sleep: 12, study: -18, workout: -12, work: -8 },
    startingSkills: { fitness: -7, discipline: -5, accounting: -2, cooking: 2 },
    skillLearning: { fitness: -0.2, discipline: -0.15, accounting: -0.1, cooking: 0.05 },
    needChanges: { replace: { hygiene: "comfort" } }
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

export function skillLearningMultiplier(key: SkillKey, traits: TraitId[]): number {
  const bonus = traits.reduce((total, trait) => total + (traitInfo[trait].skillLearning[key] ?? 0), 0);
  return Math.max(0.5, Math.min(1.5, 1 + bonus));
}

export function activityInterest(actionId: string, traits: TraitId[]): number {
  return traits.reduce((total, trait) => total + (traitInfo[trait].activityPreferences[actionId] ?? 0), 0);
}

export function learningMultiplier(courseId: string, traits: TraitId[], qualifications: QualificationId[], skills: SkillLevels): number {
  const skillBonus = (courseSkillLinks[courseId] ?? []).reduce((total, key) => total + Math.min(40, skills[key]) / 400, 0);
  const qualificationBonus = qualifications.reduce((total, qualification) => total + (qualificationLinks[qualification]?.[courseId] ?? 0), 0);
  const traitBonus = traits.reduce((total, trait) => total + (trait === "bookworm" ? 0.08 : trait === "disciplined" ? 0.04 : 0), 0);
  return 1 + Math.min(0.25, skillBonus + qualificationBonus + traitBonus);
}
