import type { SkillKey, SkillLevels } from "./skills";

export type TraitId = "disciplined" | "bookworm" | "workaholic" | "lazy";
export type QualificationId = "computer-science";

export const traitInfo: Record<TraitId, { name: string; description: string; studyInterest: number }> = {
  disciplined: { name: "Disciplined", description: "More inclined to follow through with studying and self-improvement.", studyInterest: 12 },
  bookworm: { name: "Bookworm", description: "Naturally interested in learning and studying.", studyInterest: 28 },
  workaholic: { name: "Workaholic", description: "More interested in work; studying is not especially affected.", studyInterest: 0 },
  lazy: { name: "Lazy", description: "Less inclined to choose studying when other options are available.", studyInterest: -22 }
};

const qualificationLinks: Partial<Record<QualificationId, Partial<Record<string, number>>>> = {
  "computer-science": { "business-management": 0.1 }
};

const courseSkillLinks: Record<string, SkillKey[]> = {
  "business-management": ["business", "accounting"]
};

export function activityInterest(actionId: string, traits: TraitId[]): number {
  if (actionId === "study") return traits.reduce((total, trait) => total + traitInfo[trait].studyInterest, 0);
  if (actionId === "work") return traits.includes("workaholic") ? 24 : 0;
  if (actionId === "workout") return traits.includes("disciplined") ? 8 : 0;
  return 0;
}

export function learningMultiplier(courseId: string, traits: TraitId[], qualifications: QualificationId[], skills: SkillLevels): number {
  const skillBonus = (courseSkillLinks[courseId] ?? []).reduce((total, key) => total + Math.min(40, skills[key]) / 400, 0);
  const qualificationBonus = qualifications.reduce((total, qualification) => total + (qualificationLinks[qualification]?.[courseId] ?? 0), 0);
  const traitBonus = traits.reduce((total, trait) => total + (trait === "bookworm" ? 0.08 : trait === "disciplined" ? 0.04 : 0), 0);
  return 1 + Math.min(0.25, skillBonus + qualificationBonus + traitBonus);
}
