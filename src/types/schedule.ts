export type StoreId = 'korona' | 'gorkogo';

export interface StoreConfig {
  id: StoreId;
  name: string;
  shortName: string;
  address: string;
  weekdayHours: string;
  weekendHours: string;
  colorHex: string;
  lightBgHex: string;
}

export interface Employee {
  id: string;
  fullName: string;
  defaultStore: StoreId;
  rate: number;
  isFired?: boolean;
}

export type CellStatus =
  | 'work'
  | 'off_mandatory'
  | 'off_optional'
  | 'sick'
  | 'fired'
  | 'vacation'
  | 'question';

export interface ShiftCell {
  status: CellStatus;
  store?: StoreId;
  hours?: number;
  locked?: boolean;
}

export interface StoreStaffing {
  korona: 1 | 2 | 3;
  gorkogo: 1 | 2 | 3;
}

export interface MonthSchedule {
  key: string;
  year: number;
  month: number;
  normHours: number;
  defaultStaffing: StoreStaffing;
  dayOverrides: Record<number, Partial<StoreStaffing>>;
  cells: Record<string, Record<number, ShiftCell>>;
}

export interface SchedulerOptions {
  preserveManualShifts: boolean;
  maxConsecutiveDays: number;
  allowCrossStoreSub: boolean;
  preferBalancedNineSeven: boolean;
}

export type BrushMode =
  | { type: 'menu' }
  | { type: 'off_mandatory' }
  | { type: 'off_optional' }
  | { type: 'sick' }
  | { type: 'vacation' }
  | { type: 'fired' }
  | { type: 'question' }
  | { type: 'work'; store: StoreId; hours: number };

export interface AppState {
  stores: Record<StoreId, StoreConfig>;
  employees: Employee[];
  months: Record<string, MonthSchedule>;
  activeMonthKey: string;
  schedulerOptions: SchedulerOptions;
}
