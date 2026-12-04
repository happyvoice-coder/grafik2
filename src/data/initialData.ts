import { AppState, Employee, MonthSchedule, ShiftCell, StoreConfig, StoreId } from '../types/schedule';

export const DEFAULT_STORES: Record<StoreId, StoreConfig> = {
  korona: {
    id: 'korona',
    name: '(ТЦ Корона) 50 лет ВЛКСМ, 33',
    shortName: 'ТЦ Корона',
    address: '50 лет ВЛКСМ, 33',
    weekdayHours: 'пн-пт 10:00 - 20:00',
    weekendHours: 'сб-вс 10:00 - 19:00',
    colorHex: '#F4B084',
    lightBgHex: '#FFF3EB',
  },
  gorkogo: {
    id: 'gorkogo',
    name: 'М. Горького, 26/90',
    shortName: 'М. Горького',
    address: 'ул. М. Горького, 26/90',
    weekdayHours: 'пн-пт 10:00 - 20:00',
    weekendHours: 'сб-вс 10:00 - 19:00',
    colorHex: '#BDD7EE',
    lightBgHex: '#EFF6FF',
  },
};

export const INITIAL_EMPLOYEES: Employee[] = [
  { id: 'emp-1', fullName: 'Готина Вероника Руслановна', defaultStore: 'gorkogo', rate: 0.5 },
  { id: 'emp-2', fullName: 'Мирончик Екатерина Дмитриевна', defaultStore: 'gorkogo', rate: 0.5 },
  { id: 'emp-3', fullName: 'Клейнова Анна Валерьевна', defaultStore: 'gorkogo', rate: 0.5 },
  { id: 'emp-4', fullName: 'Пискун Диана Евгеньевна', defaultStore: 'korona', rate: 0.5 },
  { id: 'emp-5', fullName: 'Островская Анастасия Михайловна', defaultStore: 'korona', rate: 0.5 },
  { id: 'emp-6', fullName: 'Сахновская Дарья Александровна', defaultStore: 'korona', rate: 0.5 },
  { id: 'emp-7', fullName: 'Пильников Александр Владимирович', defaultStore: 'korona', rate: 0.5 },
];

type Token = string;

function parseTokens(tokens: Record<number, Token>): Record<number, ShiftCell> {
  const row: Record<number, ShiftCell> = {};
  for (const [dayStr, tok] of Object.entries(tokens)) {
    const d = Number(dayStr);
    if (tok === 'V') {
      row[d] = { status: 'off_mandatory' };
    } else if (tok === 'S') {
      row[d] = { status: 'sick' };
    } else if (tok === 'O_VAC') {
      row[d] = { status: 'vacation' };
    } else if (tok === 'U') {
      row[d] = { status: 'fired' };
    } else if (tok === '?') {
      row[d] = { status: 'question' };
    } else if (tok.startsWith('B')) {
      row[d] = { status: 'work', store: 'gorkogo', hours: Number(tok.slice(1)), locked: false };
    } else if (tok.startsWith('O')) {
      row[d] = { status: 'work', store: 'korona', hours: Number(tok.slice(1)), locked: false };
    }
  }
  return row;
}

const NOV_2026: MonthSchedule = {
  key: '2026-11',
  year: 2026,
  month: 10,
  normHours: 167,
  defaultStaffing: { korona: 2, gorkogo: 2 },
  dayOverrides: {},
  cells: {
    'emp-1': parseTokens({
      1: 'B8', 2: 'B9', 4: 'B7', 5: 'B7', 7: 'B8', 8: 'B8', 10: 'B9', 11: 'V',
      12: 'B9', 13: 'B9', 16: 'V', 17: 'B9', 18: 'B9', 21: 'B8', 22: 'B8', 23: 'B7',
      26: 'B9', 27: 'B9', 28: 'B8',
    }),
    'emp-2': parseTokens({
      1: 'V', 3: 'B7', 4: 'B9', 5: 'B9', 7: 'B8', 8: 'B8', 9: 'B9', 11: 'B9',
      12: 'V', 14: 'B8', 15: 'B8', 16: 'B9', 19: 'B9', 20: 'V', 23: 'B9', 25: 'B7',
      28: 'B8', 29: 'B8', 30: 'B7',
    }),
    'emp-3': parseTokens({
      1: 'B8', 3: 'B9', 6: 'B9', 10: 'B7', 11: 'B9', 14: 'B8', 15: 'B8', 16: 'B7',
      20: 'B9', 22: 'B8', 23: 'B8', 24: 'V', 25: 'B9', 26: 'B9', 27: 'B7', 29: 'B8', 30: 'B9',
    }),
    'emp-4': parseTokens({
      2: 'O9', 3: 'O7', 4: 'O7', 6: 'O7', 7: 'O8', 8: 'O8', 11: 'O9', 12: 'O9',
      13: 'O7', 16: 'O9', 17: 'O7', 21: 'O8', 22: 'O8', 24: 'O7', 25: 'O7', 26: 'V',
      27: 'V', 28: 'O8',
    }),
    'emp-5': parseTokens({
      1: 'O8', 2: 'V', 3: 'V', 4: 'O9', 5: 'O9', 6: 'O9', 9: 'O9', 10: 'O7',
      11: 'V', 12: 'V', 13: 'V', 14: 'O8', 15: 'O8', 18: 'O9', 19: 'O9', 21: 'O8',
      22: 'O8', 25: 'O9', 26: 'O7', 27: 'B7', 30: 'O7',
    }),
    'emp-6': parseTokens({
      2: 'O7', 3: 'O9', 6: 'O7', 7: 'O8', 8: 'O8', 9: 'V', 11: 'O9', 12: 'O9',
      13: 'B7', 16: 'O7', 17: 'O9', 18: 'O7', 20: 'O7', 23: 'O9', 24: 'B7', 27: 'O7',
      28: 'O8', 29: 'O8',
    }),
    'emp-7': parseTokens({
      1: 'O8', 2: 'O7', 4: 'V', 5: 'O7', 9: 'O7', 10: 'O9', 12: 'B9', 13: 'O9',
      14: 'O8', 15: 'O8', 19: 'V', 20: 'O9', 23: 'O7', 24: 'O9', 26: 'O9', 27: 'O9',
      29: 'O8', 30: 'O9',
    }),
  },
};

const DEC_2026: MonthSchedule = {
  key: '2026-12',
  year: 2026,
  month: 11,
  normHours: 174,
  defaultStaffing: { korona: 2, gorkogo: 2 },
  dayOverrides: {},
  cells: {
    'emp-1': parseTokens({
      1: 'B9', 2: 'B7', 3: 'B9', 5: 'B8', 6: 'B8', 7: 'V', 9: 'B9', 11: 'B7',
      14: 'B9', 15: 'B7', 17: 'V', 18: 'B9', 19: 'B8', 22: 'B9', 23: 'B9', 25: 'B9',
      26: 'B8', 27: 'B8', 30: 'B7', 31: 'B9',
    }),
    'emp-2': parseTokens({
      2: 'B9', 3: 'B7', 5: 'B8', 7: 'V', 8: 'B9', 9: 'B7', 12: 'B8', 13: 'B8',
      15: 'B9', 16: 'B7', 17: 'B9', 20: 'B8', 21: 'B9', 22: 'B7', 23: 'B7', 26: 'B8',
      27: 'B8', 28: 'B7', 30: 'B9',
    }),
    'emp-3': parseTokens({
      1: 'B7', 3: 'O7', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'B7', 11: 'B9',
      12: 'B8', 13: 'B8', 15: 'V', 16: 'B9', 17: 'B7', 19: 'B8', 20: 'B8', 21: 'B7',
      23: 'B9', 25: 'B9', 28: 'B9', 29: 'B9', 31: 'B9',
    }),
    'emp-4': parseTokens({
      1: 'O9', 3: 'O9', 5: 'O8', 6: 'O8', 7: 'O9', 8: 'O9', 10: 'O9', 11: 'B7',
      12: 'O8', 13: 'O8', 17: 'O7', 18: 'O9', 19: 'O7', 24: 'O7', 25: 'O9', 26: '?',
      27: 'O8', 28: 'O9', 31: 'O9',
    }),
    'emp-5': parseTokens({
      1: 'V', 2: 'O9', 4: 'O7', 5: 'O8', 6: 'O8', 7: 'B7', 9: 'O7', 10: 'O9',
      14: 'O9', 15: 'O7', 16: 'V', 17: 'B7', 19: 'O8', 20: 'O8', 21: 'O9', 22: 'O7',
      23: 'O9', 26: 'O8', 29: 'B7', 30: 'O9',
    }),
    'emp-6': parseTokens({
      1: 'O7', 3: 'O9', 4: 'B7', 7: 'O9', 8: 'O7', 10: 'B7', 12: 'O8', 13: 'O8',
      14: 'O7', 17: 'O7', 18: 'O9', 19: 'V', 21: 'O9', 23: 'O9', 25: '?', 26: 'O8',
      27: 'O8', 29: 'O9', 30: 'O7',
    }),
    'emp-7': parseTokens({
      2: 'O7', 3: 'O9', 4: 'O8', 5: 'O8', 6: 'O8', 7: 'O7', 9: 'O9', 10: 'O7',
      11: 'O9', 14: 'B7', 15: 'O9', 16: 'O9', 19: 'O8', 20: 'O8', 22: 'O7', 23: 'V',
      24: 'B7', 25: 'O9', 27: '?', 28: 'O7', 29: 'O7', 31: 'O9',
    }),
  },
};

export function estimateMonthNormHours(year: number, month: number): number {
  const days = new Date(year, month + 1, 0).getDate();
  let weekdays = 0;
  for (let d = 1; d <= days; d++) {
    if (month === 0 && d === 1) continue;
    const dow = new Date(year, month, d).getDay();
    if (dow !== 0 && dow !== 6) weekdays++;
  }
  return weekdays * 8;
}

export function createEmptyMonthSchedule(
  year: number,
  month: number,
  defaultStaffing = { korona: 2 as 1 | 2 | 3, gorkogo: 2 as 1 | 2 | 3 }
): MonthSchedule {
  const mm = String(month + 1).padStart(2, '0');
  return {
    key: `${year}-${mm}`,
    year,
    month,
    normHours: estimateMonthNormHours(year, month),
    defaultStaffing: { ...defaultStaffing },
    dayOverrides: {},
    cells: {},
  };
}

export function createInitialAppState(): AppState {
  return {
    stores: DEFAULT_STORES,
    employees: INITIAL_EMPLOYEES,
    months: {
      '2026-11': NOV_2026,
      '2026-12': DEC_2026,
    },
    activeMonthKey: '2026-12',
    schedulerOptions: {
      preserveManualShifts: true,
      maxConsecutiveDays: 4,
      allowCrossStoreSub: true,
      preferBalancedNineSeven: true,
    },
  };
}
