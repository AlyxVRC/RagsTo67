import { allSkills } from "../data";

export type SkillKey = string;
export type SkillLevels = Record<string, number>;

export const skillNames: Record<string, string> = Object.fromEntries(allSkills.map(skill => [skill.id, skill.label]));
export const trackedSkillKeys = allSkills.map(skill => skill.id);
export const skillCategories: Record<string, string> = Object.fromEntries(allSkills.map(skill => [skill.id, skill.category]));
export const negativeSkillKeys = new Set(allSkills.filter(skill => skill.polarity === "negative").map(skill => skill.id));

export function decaySkills(levels: SkillLevels, minutes: number): void {
  for (const key of Object.keys(levels)) {
    if (skillNames[key]) levels[key] = Math.max(0, Math.min(100, levels[key] - minutes / 60 * 0.015));
  }
}

export function addSkill(levels: SkillLevels, key: SkillKey, amount: number): void {
  if (!skillNames[key]) return;
  levels[key] = Math.max(0, Math.min(100, (levels[key] ?? 0) + amount));
}
