import {
  Employee,
  MonthSchedule,
  SchedulerOptions,
  ShiftCell,
  StoreId,
} from '../types/schedule';
import { getMonthDays } from './dateUtils';

export const HARD_MAX_CONSECUTIVE_DAYS = 5;

export interface EmployeeStats {
  totalHours: number;
  totalShifts: number;
  gorkogoShifts: number;
  koronaShifts: number;
  mandatoryOffs: number;
  sickDays: number;
  vacationDays: number;
  weekendShifts: number;
  questionDays: number;
  maxConsecutiveStreak: number;
}

export function isStoreHoliday(month: number, day: number): boolean {
  return month === 0 && day === 1;
}

export interface DayStoreCoverage {
  count: number;
  target: 0 | 1 | 2 | 3;
  hours: number[];
  employeeIds: string[];
}

export interface DayCoverage {
  gorkogo: DayStoreCoverage;
  korona: DayStoreCoverage;
}

export interface AutoScheduleResult {
  schedule: MonthSchedule;
  filledCount: number;
  understaffedDays: Array<{ day: number; store: StoreId; actual: number; target: number }>;
}

export function getTargetStaffing(
  schedule: MonthSchedule,
  day: number,
  store: StoreId
): 0 | 1 | 2 | 3 {
  if (isStoreHoliday(schedule.month, day)) return 0;
  return schedule.dayOverrides[day]?.[store] ?? schedule.defaultStaffing[store];
}

export function getEmployeeStats(
  schedule: MonthSchedule,
  employeeId: string,
  daysCount: number
): EmployeeStats {
  const row = schedule.cells[employeeId] ?? {};
  const days = getMonthDays(schedule.year, schedule.month);

  let totalHours = 0;
  let totalShifts = 0;
  let gorkogoShifts = 0;
  let koronaShifts = 0;
  let mandatoryOffs = 0;
  let sickDays = 0;
  let vacationDays = 0;
  let weekendShifts = 0;
  let questionDays = 0;
  let currentStreak = 0;
  let maxConsecutiveStreak = 0;

  for (let d = 1; d <= daysCount; d++) {
    const cell = row[d];
    if (cell?.status === 'work') {
      currentStreak += 1;
      if (currentStreak > maxConsecutiveStreak) {
        maxConsecutiveStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
    }

    if (!cell) continue;
    if (cell.status === 'work' && cell.hours && cell.store) {
      totalHours += cell.hours;
      totalShifts += 1;
      if (cell.store === 'gorkogo') gorkogoShifts += 1;
      if (cell.store === 'korona') koronaShifts += 1;
      if (days[d - 1]?.isWeekend) weekendShifts += 1;
    } else if (cell.status === 'off_mandatory') {
      mandatoryOffs += 1;
    } else if (cell.status === 'sick') {
      sickDays += 1;
    } else if (cell.status === 'vacation') {
      vacationDays += 1;
    } else if (cell.status === 'question') {
      questionDays += 1;
    }
  }

  return {
    totalHours,
    totalShifts,
    gorkogoShifts,
    koronaShifts,
    mandatoryOffs,
    sickDays,
    vacationDays,
    weekendShifts,
    questionDays,
    maxConsecutiveStreak,
  };
}

export function getDayCoverage(
  schedule: MonthSchedule,
  employees: Employee[],
  day: number
): DayCoverage {
  const gorkogoIds: string[] = [];
  const gorkogoHours: number[] = [];
  const koronaIds: string[] = [];
  const koronaHours: number[] = [];

  for (const emp of employees) {
    const cell = schedule.cells[emp.id]?.[day];
    if (cell?.status === 'work' && cell.store) {
      if (cell.store === 'gorkogo') {
        gorkogoIds.push(emp.id);
        gorkogoHours.push(cell.hours ?? 8);
      } else {
        koronaIds.push(emp.id);
        koronaHours.push(cell.hours ?? 8);
      }
    }
  }

  return {
    gorkogo: {
      count: gorkogoIds.length,
      target: getTargetStaffing(schedule, day, 'gorkogo'),
      hours: gorkogoHours,
      employeeIds: gorkogoIds,
    },
    korona: {
      count: koronaIds.length,
      target: getTargetStaffing(schedule, day, 'korona'),
      hours: koronaHours,
      employeeIds: koronaIds,
    },
  };
}

function isProtectedNonWork(cell: ShiftCell | undefined): boolean {
  if (!cell) return false;
  return (
    cell.status === 'off_mandatory' ||
    cell.status === 'sick' ||
    cell.status === 'vacation' ||
    cell.status === 'fired'
  );
}

function getConsecutiveStreakAround(
  row: Record<number, ShiftCell>,
  day: number,
  daysCount: number
): { before: number; after: number; totalIfWorked: number } {
  let before = 0;
  for (let d = day - 1; d >= 1; d--) {
    if (row[d]?.status === 'work') before++;
    else break;
  }
  let after = 0;
  for (let d = day + 1; d <= daysCount; d++) {
    if (row[d]?.status === 'work') after++;
    else break;
  }
  return { before, after, totalIfWorked: before + 1 + after };
}

function planHoursForStoreDay(
  targetCount: 0 | 1 | 2 | 3,
  isWeekend: boolean,
  existingLockedHours: number[]
): number[] {
  if (targetCount === 0) return [];
  if (isWeekend) {
    const needed = Math.max(0, targetCount - existingLockedHours.length);
    return Array(needed).fill(8);
  }

  const needed = Math.max(0, targetCount - existingLockedHours.length);
  if (needed === 0) return [];

  if (targetCount === 1) {
    return [9];
  }

  if (targetCount === 2) {
    if (existingLockedHours.length === 1) {
      return [existingLockedHours[0] >= 9 ? 7 : 9];
    }
    return [9, 7];
  }

  const result: number[] = [];
  const hasNine = existingLockedHours.some((h) => h >= 9);
  if (!hasNine) {
    result.push(9);
  }
  while (result.length < needed) {
    result.push(7);
  }
  return result;
}

export function generateAutoSchedule(
  schedule: MonthSchedule,
  employees: Employee[],
  options: SchedulerOptions
): AutoScheduleResult {
  const days = getMonthDays(schedule.year, schedule.month);
  const daysCount = days.length;
  const activeEmployees = employees.filter((e) => !e.isFired);

  const nextCells: Record<string, Record<number, ShiftCell>> = {};
  for (const emp of employees) {
    const srcRow = schedule.cells[emp.id] ?? {};
    const dstRow: Record<number, ShiftCell> = {};
    for (let d = 1; d <= daysCount; d++) {
      const cell = srcRow[d];
      if (!cell) continue;
      if (isProtectedNonWork(cell)) {
        dstRow[d] = { ...cell };
      } else if (cell.status === 'work' && options.preserveManualShifts && cell.locked) {
        dstRow[d] = { ...cell };
      }
    }
    nextCells[emp.id] = dstRow;
  }

  const availabilityByEmp: Record<string, number> = {};
  let totalAvail = 0;
  for (const emp of activeEmployees) {
    let avail = 0;
    for (let d = 1; d <= daysCount; d++) {
      if (!isProtectedNonWork(nextCells[emp.id]?.[d])) {
        avail++;
      }
    }
    availabilityByEmp[emp.id] = Math.max(1, avail);
    totalAvail += availabilityByEmp[emp.id];
  }
  const avgAvail = activeEmployees.length > 0 ? totalAvail / activeEmployees.length : 1;

  const hoursByEmp: Record<string, number> = {};
  const weekendByEmp: Record<string, number> = {};
  for (const emp of activeEmployees) {
    let h = 0;
    let w = 0;
    for (let d = 1; d <= daysCount; d++) {
      const cell = nextCells[emp.id]?.[d];
      if (cell?.status === 'work') {
        h += cell.hours ?? 8;
        if (days[d - 1].isWeekend) w++;
      }
    }
    hoursByEmp[emp.id] = h;
    weekendByEmp[emp.id] = w;
  }

  let filledCount = 0;
  const preferredMaxStreak = Math.min(HARD_MAX_CONSECUTIVE_DAYS, Math.max(2, options.maxConsecutiveDays));

  const getNormalizedHours = (empId: string) => {
    const availRatio = availabilityByEmp[empId] / avgAvail;
    return hoursByEmp[empId] / Math.max(0.25, availRatio);
  };

  for (const dayMeta of days) {
    const d = dayMeta.day;
    if (isStoreHoliday(schedule.month, d)) continue;

    const storesOrder: StoreId[] = (['gorkogo', 'korona'] as StoreId[]).sort((a, b) => {
      const countA = activeEmployees.filter(
        (e) => e.defaultStore === a && !isProtectedNonWork(nextCells[e.id]?.[d])
      ).length;
      const countB = activeEmployees.filter(
        (e) => e.defaultStore === b && !isProtectedNonWork(nextCells[e.id]?.[d])
      ).length;
      const needA = getTargetStaffing(schedule, d, a);
      const needB = getTargetStaffing(schedule, d, b);
      return countA - needA - (countB - needB);
    });

    const assignForStore = (store: StoreId, pass: 'primary_strict' | 'sub_strict' | 'relaxed') => {
      const target = getTargetStaffing(schedule, d, store);
      const existing: string[] = [];
      const existingHours: number[] = [];

      for (const emp of activeEmployees) {
        const cell = nextCells[emp.id]?.[d];
        if (cell?.status === 'work' && cell.store === store) {
          existing.push(emp.id);
          existingHours.push(cell.hours ?? 8);
        }
      }

      if (existing.length >= target) return;

      const plannedHours = planHoursForStoreDay(target, dayMeta.isWeekend, existingHours);
      plannedHours.sort((a, b) => b - a);

      for (const shiftHours of plannedHours) {
        const candidates = activeEmployees.filter((emp) => {
          const row = nextCells[emp.id];
          if (row[d]?.status === 'work' || isProtectedNonWork(row[d])) return false;

          if (pass === 'primary_strict' && emp.defaultStore !== store) return false;
          if (pass === 'sub_strict' && !options.allowCrossStoreSub && emp.defaultStore !== store) {
            return false;
          }
          if (pass === 'relaxed' && !options.allowCrossStoreSub && emp.defaultStore !== store) {
            return false;
          }

          const streak = getConsecutiveStreakAround(row, d, daysCount);
          if (streak.totalIfWorked > HARD_MAX_CONSECUTIVE_DAYS) return false;

          const limit =
            pass === 'relaxed'
              ? Math.min(HARD_MAX_CONSECUTIVE_DAYS, preferredMaxStreak + 1)
              : preferredMaxStreak;

          if (streak.totalIfWorked > limit) return false;
          return true;
        });

        if (candidates.length === 0) continue;

        candidates.sort((a, b) => {
          const scoreEmp = (emp: Employee) => {
            const row = nextCells[emp.id];
            const streak = getConsecutiveStreakAround(row, d, daysCount);
            let score = getNormalizedHours(emp.id) * 1.6;

            if (streak.before === 1) score -= 5;
            else if (streak.before === 2) score += 7;
            else if (streak.before === 3) score += 26;
            else if (streak.before >= 4) score += 60;

            if (streak.after >= 1) score += streak.after * 12;

            if (emp.defaultStore !== store) score += 45;
            if (dayMeta.isWeekend) score += weekendByEmp[emp.id] * 14;

            return score;
          };
          return scoreEmp(a) - scoreEmp(b);
        });

        const chosen = candidates[0];
        nextCells[chosen.id][d] = {
          status: 'work',
          store,
          hours: shiftHours,
          locked: false,
        };
        hoursByEmp[chosen.id] += shiftHours;
        if (dayMeta.isWeekend) weekendByEmp[chosen.id] += 1;
        filledCount++;
      }
    };

    for (const store of storesOrder) assignForStore(store, 'primary_strict');
    for (const store of storesOrder) assignForStore(store, 'sub_strict');
    for (const store of storesOrder) assignForStore(store, 'relaxed');
  }

  for (let iter = 0; iter < 50; iter++) {
    let improved = false;
    for (const dayMeta of days) {
      if (dayMeta.isWeekend) continue;
      const d = dayMeta.day;
      for (const store of ['gorkogo', 'korona'] as StoreId[]) {
        const workers = activeEmployees.filter((emp) => {
          const c = nextCells[emp.id]?.[d];
          return c?.status === 'work' && c.store === store && !c.locked;
        });
        if (workers.length < 2) continue;

        for (let i = 0; i < workers.length; i++) {
          for (let j = i + 1; j < workers.length; j++) {
            const e1 = workers[i];
            const e2 = workers[j];
            const c1 = nextCells[e1.id][d];
            const c2 = nextCells[e2.id][d];
            const h1 = c1.hours ?? 8;
            const h2 = c2.hours ?? 8;
            if (h1 === h2) continue;

            const n1 = getNormalizedHours(e1.id);
            const n2 = getNormalizedHours(e2.id);
            const diffBefore = Math.abs(n1 - n2);

            const n1After =
              (hoursByEmp[e1.id] - h1 + h2) / Math.max(0.25, availabilityByEmp[e1.id] / avgAvail);
            const n2After =
              (hoursByEmp[e2.id] - h2 + h1) / Math.max(0.25, availabilityByEmp[e2.id] / avgAvail);
            const diffAfter = Math.abs(n1After - n2After);

            if (diffAfter + 0.5 < diffBefore) {
              nextCells[e1.id][d] = { ...c1, hours: h2 };
              nextCells[e2.id][d] = { ...c2, hours: h1 };
              hoursByEmp[e1.id] = hoursByEmp[e1.id] - h1 + h2;
              hoursByEmp[e2.id] = hoursByEmp[e2.id] - h2 + h1;
              improved = true;
            }
          }
        }
      }
    }
    if (!improved) break;
  }

  for (let iter = 0; iter < 40; iter++) {
    let swapped = false;
    for (const dayMeta of days) {
      const d = dayMeta.day;
      for (const store of ['gorkogo', 'korona'] as StoreId[]) {
        const workers = activeEmployees.filter((emp) => {
          const c = nextCells[emp.id]?.[d];
          return c?.status === 'work' && c.store === store && !c.locked;
        });
        const rested = activeEmployees.filter((emp) => {
          const row = nextCells[emp.id];
          if (row[d]?.status === 'work' || isProtectedNonWork(row[d])) return false;
          if (!options.allowCrossStoreSub && emp.defaultStore !== store) return false;
          const streak = getConsecutiveStreakAround(row, d, daysCount);
          return streak.totalIfWorked <= preferredMaxStreak;
        });

        for (const wEmp of workers) {
          const wCell = nextCells[wEmp.id][d];
          const wHours = wCell.hours ?? 8;
          for (const rEmp of rested) {
            if (rEmp.defaultStore !== store && wEmp.defaultStore === store) continue;
            const nW = getNormalizedHours(wEmp.id);
            const nR = getNormalizedHours(rEmp.id);
            if (nW - nR > 12) {
              nextCells[rEmp.id][d] = { ...wCell, locked: false };
              delete nextCells[wEmp.id][d];
              hoursByEmp[wEmp.id] -= wHours;
              hoursByEmp[rEmp.id] += wHours;
              swapped = true;
              break;
            }
          }
          if (swapped) break;
        }
      }
    }
    if (!swapped) break;
  }

  const nextSchedule: MonthSchedule = {
    ...schedule,
    cells: nextCells,
  };

  const understaffedDays: Array<{ day: number; store: StoreId; actual: number; target: number }> = [];
  for (const dayMeta of days) {
    const cov = getDayCoverage(nextSchedule, activeEmployees, dayMeta.day);
    if (cov.gorkogo.count < cov.gorkogo.target) {
      understaffedDays.push({
        day: dayMeta.day,
        store: 'gorkogo',
        actual: cov.gorkogo.count,
        target: cov.gorkogo.target,
      });
    }
    if (cov.korona.count < cov.korona.target) {
      understaffedDays.push({
        day: dayMeta.day,
        store: 'korona',
        actual: cov.korona.count,
        target: cov.korona.target,
      });
    }
  }

  return {
    schedule: nextSchedule,
    filledCount,
    understaffedDays,
  };
}
