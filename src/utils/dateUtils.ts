const MONTH_NAMES_NOM = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const WEEKDAY_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export interface DayMeta {
  day: number;
  weekdayShort: string;
  isWeekend: boolean;
  dayOfWeek: number;
}

export function getMonthDays(year: number, month: number): DayMeta[] {
  const totalDays = new Date(year, month + 1, 0).getDate();
  const result: DayMeta[] = [];
  for (let d = 1; d <= totalDays; d++) {
    const dow = new Date(year, month, d).getDay();
    result.push({
      day: d,
      weekdayShort: WEEKDAY_SHORT[dow],
      isWeekend: dow === 0 || dow === 6,
      dayOfWeek: dow,
    });
  }
  return result;
}

export function getMonthTitle(year: number, month: number): string {
  return `${MONTH_NAMES_NOM[month]} ${year}`;
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function stepMonth(year: number, month: number, delta: number): { year: number; month: number; key: string } {
  const d = new Date(year, month + delta, 1);
  return {
    year: d.getFullYear(),
    month: d.getMonth(),
    key: getMonthKey(d.getFullYear(), d.getMonth()),
  };
}

export function getShortEmployeeName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} ${parts[1][0]}.`;
  return `${parts[0]} ${parts[1][0]}.${parts[2][0]}.`;
}
