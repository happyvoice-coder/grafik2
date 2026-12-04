import { createInitialAppState } from '../data/initialData';
import { AppState, MonthSchedule } from '../types/schedule';

const STORAGE_KEY = 'bobruisk_shift_schedule_v2';
const LEGACY_STORAGE_KEY = 'bobruisk_shift_schedule_v1';

function migrateLegacyLocks(months: Record<string, MonthSchedule>): Record<string, MonthSchedule> {
  const migrated: Record<string, MonthSchedule> = {};
  for (const [key, month] of Object.entries(months)) {
    const nextCells: MonthSchedule['cells'] = {};
    for (const [empId, row] of Object.entries(month.cells ?? {})) {
      const nextRow: MonthSchedule['cells'][string] = {};
      for (const [dayStr, cell] of Object.entries(row ?? {})) {
        const day = Number(dayStr);
        if (cell.status === 'work') {
          nextRow[day] = { ...cell, locked: false };
        } else {
          nextRow[day] = cell;
        }
      }
      nextCells[empId] = nextRow;
    }
    migrated[key] = { ...month, cells: nextCells };
  }
  return migrated;
}

export function loadAppState(): AppState {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AppState>;
      const initial = createInitialAppState();
      return {
        stores: parsed.stores ?? initial.stores,
        employees:
          Array.isArray(parsed.employees) && parsed.employees.length > 0
            ? parsed.employees
            : initial.employees,
        months:
          parsed.months && Object.keys(parsed.months).length > 0
            ? parsed.months
            : initial.months,
        activeMonthKey: parsed.activeMonthKey ?? initial.activeMonthKey,
        schedulerOptions: {
          ...initial.schedulerOptions,
          ...(parsed.schedulerOptions ?? {}),
        },
      };
    }

    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<AppState>;
      const initial = createInitialAppState();
      const migratedState: AppState = {
        stores: parsed.stores ?? initial.stores,
        employees:
          Array.isArray(parsed.employees) && parsed.employees.length > 0
            ? parsed.employees
            : initial.employees,
        months:
          parsed.months && Object.keys(parsed.months).length > 0
            ? migrateLegacyLocks(parsed.months)
            : initial.months,
        activeMonthKey: parsed.activeMonthKey ?? initial.activeMonthKey,
        schedulerOptions: {
          ...initial.schedulerOptions,
          ...(parsed.schedulerOptions ?? {}),
        },
      };
      saveAppState(migratedState);
      return migratedState;
    }

    return createInitialAppState();
  } catch {
    return createInitialAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

export function resetAppState(): AppState {
  const initial = createInitialAppState();
  saveAppState(initial);
  return initial;
}
