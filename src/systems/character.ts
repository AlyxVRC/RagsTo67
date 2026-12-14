import { liveNeeds, liveTraits, liveQualifications, liveCourses } from "../data";
import { trackedSkillKeys, type SkillKey, type SkillLevels } from "./skills";

export type TraitId = string;
export type QualificationId = string;
export type NeedKey = string;
export type NeedDefinition = { label: string; description: string; decay: number };
type TraitProfile = {
  name: string; description: string; needs: string; wants: string; studyInterest: number;
  activityPreferences: Partial<Record<string, number>>;
  startingSkills: Partial<Record<SkillKey, number>>;
  skillLearning: Partial<Record<SkillKey, number>>;
  needChanges: { add?: NeedKey[]; remove?: NeedKey[]; replace?: Partial<Record<NeedKey, NeedKey>> };
};

export const needDefinitions: Record<NeedKey, NeedDefinition> = Object.fromEntries(
  liveNeeds.map(need => [need.id, { label: need.label, description: need.description, decay: need.decay }])
);
export const traitInfo: Record<TraitId, TraitProfile> = Object.fromEntries(
  liveTraits.map(trait => [trait.id, trait])
);
const baseNeeds: NeedKey[] = liveNeeds.filter(need => need.base).map(need => need.id);
const startingNeedValues: Record<string, number> = {
  hunger: 72, energy: 82, hygiene: 88, mood: 70, routine: 72, stimulation: 68, purpose: 70, comfort: 72
};

export function activeNeedKeys(traits: TraitId[]): NeedKey[] {
  const keys = new Set<NeedKey>(baseNeeds);
  for (const trait of traits) {
    const changes = traitInfo[trait]?.needChanges;
    if (!changes) continue;
    for (const key of changes.remove ?? []) keys.delete(key);
    for (const [from, to] of Object.entries(changes.replace ?? {})) { keys.delete(from); if (to) keys.add(to); }
    for (const key of changes.add ?? []) keys.add(key);
  }
  return [...keys].filter(key => Boolean(needDefinitions[key]));
}
export function startingNeeds(traits: TraitId[]): Record<NeedKey, number> {
  return Object.fromEntries(activeNeedKeys(traits).map(key => [key, startingNeedValues[key] ?? 70]));
}

const baseStartingSkills: SkillLevels = { discipline: 8, accounting: 0, cooking: 5, fitness: 10, business: 0, communication: 5 };
export function startingSkillLevels(traits: TraitId[]): SkillLevels {
  const levels: SkillLevels = Object.fromEntries(trackedSkillKeys.map(key => [key, baseStartingSkills[key] ?? 0]));
  for (const trait of traits) {
    for (const [key, adjustment] of Object.entries(traitInfo[trait]?.startingSkills ?? {})) {
      if (!(key in levels)) continue;
      levels[key] = Math.max(0, Math.min(100, levels[key] + (adjustment ?? 0)));
    }
  }
  return levels;
}
export function skillLearningMultiplier(key: SkillKey, traits: TraitId[]): number {
  const bonus = traits.reduce((total, trait) => total + (traitInfo[trait]?.skillLearning[key] ?? 0), 0);
  return Math.max(0.5, Math.min(1.5, 1 + bonus));
}
export function activityInterest(actionId: string, traits: TraitId[]): number {
  return traits.reduce((total, trait) => total + (traitInfo[trait]?.activityPreferences[actionId] ?? 0), 0);
}
export function learningMultiplier(courseId: string, traits: TraitId[], qualifications: QualificationId[], skills: SkillLevels): number {
  const course = liveCourses.find(item => item.id === courseId);
  const skillBonus = Object.keys(course?.skillXp ?? {}).reduce((total, key) => total + Math.min(40, skills[key] ?? 0) / 400, 0);
  const qualificationBonus = qualifications.reduce((total, qualification) => {
    const data = liveQualifications.find(item => item.id === qualification);
    return total + (qualification === "computer-science" && courseId === "business-management" ? 0.1 : 0) + ((data as { learningBonus?: Record<string, number> } | undefined)?.learningBonus?.[courseId] ?? 0);
  }, 0);
  const traitBonus = traits.reduce((total, trait) => total + (trait === "bookworm" ? 0.08 : trait === "disciplined" ? 0.04 : 0), 0);
  return 1 + Math.min(0.25, skillBonus + qualificationBonus + traitBonus);
}
