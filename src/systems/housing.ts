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

export function placeFurnitureForMove(
  oldRooms: HousingRoom[],
  newRooms: HousingRoom[],
  catalog: HousingFurniture[]
): { rooms: HousingRoom[]; storage: string[] } {
  const rooms = newRooms.map(room => ({ ...room, furniture: [...(room.furniture ?? [])] }));
  const storage: string[] = [];
  const used = (room: HousingRoom) => room.furniture.reduce((sum, id) => sum + (catalog.find(item => item.id === id)?.area ?? 0), 0);
  for (const oldRoom of oldRooms) {
    for (const id of oldRoom.furniture ?? []) {
      const item = catalog.find(entry => entry.id === id);
      if (!item) { storage.push(id); continue; }
      const allowed = (room: HousingRoom) => !item.rooms?.length || item.rooms.includes(room.id);
      const matching = rooms.find(room => room.id === oldRoom.id && allowed(room) && used(room) + item.area <= room.floorSize);
      const destination = matching ?? rooms.find(room => allowed(room) && used(room) + item.area <= room.floorSize);
      if (destination) destination.furniture.push(id);
      else storage.push(id);
    }
  }
  return { rooms, storage };
}
