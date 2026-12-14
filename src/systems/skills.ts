export type SkillKey = "discipline" | "accounting" | "cooking" | "fitness" | "business" | "communication";

export const skillNames: Record<SkillKey, string> = {
  discipline: "Discipline",
  accounting: "Accounting",
  cooking: "Cooking",
  fitness: "Fitness",
  business: "Business",
  communication: "Communication"
};

export type SkillLevels = Record<SkillKey, number>;

export function decaySkills(levels: SkillLevels, minutes: number): void {
  for (const key of Object.keys(levels) as SkillKey[]) {
    levels[key] = Math.max(0, levels[key] - minutes / 60 * 0.015);
  }
}

export function addSkill(levels: SkillLevels, key: SkillKey, amount: number): void {
  levels[key] = (levels[key] ?? 0) + amount;
}
