export type HousingJob = { wage: number; weeklyHours: number; levels?: { payMult: number }[] };
export type HousingEmployment = { jobId: string; level: number };
export type HousingRoom = { id: string; name: string; floorSize: number; furniture: string[] };
export type HousingFurniture = { id: string; area: number; rooms?: string[] };

export function monthlyIncome(employments: HousingEmployment[], jobs: HousingJob[]): number {
  return employments.reduce((total, employment) => {
    const job = jobs.find(item => (item as any).id === employment.jobId);
    if (!job) return total;
    const level = job.levels?.[Math.max(0, Math.min(employment.level, (job.levels?.length ?? 1) - 1))];
    return total + job.wage * (level?.payMult ?? 1) * job.weeklyHours * 4.3;
  }, 0);
}

export function housingEligibility(input: {
  rentPerMonth: number;
  monthlyIncome: number;
  cash: number;
  bank: number;
}): { eligible: boolean; incomeEligible: boolean; savingsEligible: boolean; reason: string } {
  const incomeEligible = input.monthlyIncome >= input.rentPerMonth * 2.5;
  const savingsEligible = input.cash + input.bank >= input.rentPerMonth * 6;
  return {
    eligible: incomeEligible || savingsEligible,
    incomeEligible,
    savingsEligible,
    reason: incomeEligible ? "Income requirement met" : savingsEligible ? "Savings requirement met" : `Needs €${(input.rentPerMonth * 2.5).toFixed(0)}/month income or €${(input.rentPerMonth * 6).toFixed(0)} in cash and bank`
  };
}

export function payFromBankThenCash(bank: number, cash: number, amount: number) {
  const fromBank = Math.min(Math.max(0, bank), Math.max(0, amount));
  const remaining = Math.max(0, amount - fromBank);
  const fromCash = Math.min(Math.max(0, cash), remaining);
  return {
    bank: bank - fromBank,
    cash: cash - fromCash,
    paid: fromBank + fromCash,
    arrears: Math.max(0, amount - fromBank - fromCash)
  };
}

// Furniture belongs to the property, not to rooms (owner decision 2026-12-14): on a
// move, carry items in order while they fit the new property's total floor area;
// the rest goes to storage to place later.
export function placeFurnitureForMove(
  oldFurniture: string[],
  newFloorSize: number,
  catalog: HousingFurniture[]
): { furniture: string[]; storage: string[] } {
  const furniture: string[] = [];
  const storage: string[] = [];
  const area = (id: string) => catalog.find(item => item.id === id)?.area ?? 0;
  let used = 0;
  for (const id of oldFurniture) {
    if (catalog.find(item => item.id === id) && used + area(id) <= newFloorSize) { furniture.push(id); used += area(id); }
    else storage.push(id);
  }
  return { furniture, storage };
}
