import React, { useEffect, useState } from 'react';
import {
  BrushMode,
  Employee,
  MonthSchedule,
  ShiftCell,
  StoreConfig,
  StoreId,
  StoreStaffing,
} from '../types/schedule';
import { DayMeta, getShortEmployeeName } from '../utils/dateUtils';
import { getDayCoverage, getEmployeeStats, getTargetStaffing, isStoreHoliday } from '../utils/scheduler';

interface ScheduleGridProps {
  schedule: MonthSchedule;
  days: DayMeta[];
  employees: Employee[];
  stores: Record<StoreId, StoreConfig>;
  brush: BrushMode;
  onCellClick: (employeeId: string, day: number) => void;
  onPaintCell: (employeeId: string, day: number) => void;
  onDayOverrideChange: (day: number, override: Partial<StoreStaffing> | null) => void;
  onNormChange: (normHours: number) => void;
}

function renderCellAppearance(
  cell: ShiftCell | undefined,
  stores: Record<StoreId, StoreConfig>
): { label: string; bg: string; textClass: string; title: string } {
  if (!cell || cell.status === 'off_optional') {
    return {
      label: '',
      bg: '#FFFFFF',
      textClass: 'text-slate-400',
      title: 'Необязательный выходной',
    };
  }
  switch (cell.status) {
    case 'work': {
      const store = stores[cell.store ?? 'gorkogo'];
      return {
        label: String(cell.hours ?? 8),
        bg: store.colorHex,
        textClass: 'text-slate-950 font-bold',
        title: `${store.shortName}: ${cell.hours ?? 8} ч${cell.locked ? ' (закреплено)' : ' (авто)'}`,
      };
    }
    case 'off_mandatory':
      return {
        label: 'В',
        bg: '#9CA3AF',
        textClass: 'text-slate-900/80 font-semibold text-[11px]',
        title: 'Обязательный выходной (заблокировано для генератора)',
      };
    case 'sick':
      return {
        label: 'Б',
        bg: '#FACC15',
        textClass: 'text-slate-950 font-bold',
        title: 'Больничный',
      };
    case 'fired':
      return {
        label: 'У',
        bg: '#EF4444',
        textClass: 'text-white font-bold',
        title: 'Уволен',
      };
    case 'vacation':
      return {
        label: 'О',
        bg: '#84CC16',
        textClass: 'text-slate-950 font-bold',
        title: 'Отпуск',
      };
    case 'question':
      return {
        label: '?',
        bg: '#FEF3C7',
        textClass: 'text-amber-900 font-bold',
        title: 'Под вопросом',
      };
  }
}

export const ScheduleGrid: React.FC<ScheduleGridProps> = ({
  schedule,
  days,
  employees,
  stores,
  brush,
  onCellClick,
  onPaintCell,
  onDayOverrideChange,
  onNormChange,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [activeDayPopover, setActiveDayPopover] = useState<number | null>(null);
  const [editingNorm, setEditingNorm] = useState(false);
  const [normDraft, setNormDraft] = useState(String(schedule.normHours));

  useEffect(() => {
    setNormDraft(String(schedule.normHours));
  }, [schedule.normHours, schedule.key]);

  useEffect(() => {
    const handleUp = () => setIsDragging(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDayPopover(null);
    };
    const handleDocClick = () => setActiveDayPopover(null);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('click', handleDocClick);
    return () => {
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('click', handleDocClick);
    };
  }, []);

  const activeEmployees = employees.filter((e) => !e.isFired);
  const totalTeamHours = activeEmployees.reduce(
    (sum, emp) => sum + getEmployeeStats(schedule, emp.id, days.length).totalHours,
    0
  );
  const avgHours = activeEmployees.length > 0 ? Math.round(totalTeamHours / activeEmployees.length) : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="schedule-scroll overflow-x-auto relative">
        <table className="w-full border-collapse text-xs select-none">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300">
              <th
                scope="col"
                className="sticky left-0 z-20 bg-slate-100 border-r border-slate-300 px-3 py-2.5 text-left font-display font-bold text-slate-900 min-w-[132px] sm:min-w-[236px]"
              >
                <span className="hidden sm:inline">Ф.И.О. сотрудника</span>
                <span className="sm:hidden">Сотрудник</span>
              </th>

              {days.map((d) => {
                const isHoliday = isStoreHoliday(schedule.month, d.day);
                const hasOverride = Boolean(schedule.dayOverrides[d.day]);
                const gTarget = getTargetStaffing(schedule, d.day, 'gorkogo');
                const kTarget = getTargetStaffing(schedule, d.day, 'korona');
                const isCustom =
                  !isHoliday &&
                  (gTarget !== schedule.defaultStaffing.gorkogo ||
                    kTarget !== schedule.defaultStaffing.korona);

                return (
                  <th
                    key={d.day}
                    scope="col"
                    className={`relative border-r border-slate-200 min-w-[34px] w-[34px] sm:min-w-[36px] sm:w-[36px] p-0 transition-colors ${
                      isHoliday ? 'bg-amber-50' : d.isWeekend ? 'bg-sky-50' : 'bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDayPopover(activeDayPopover === d.day ? null : d.day);
                      }}
                      title={
                        isHoliday
                          ? '1 января — праздничный выходной у всех'
                          : `Настроить штат на ${d.day} число (${d.weekdayShort})`
                      }
                      className="w-full h-full py-1.5 flex flex-col items-center justify-center hover:bg-slate-200/70 transition-colors cursor-pointer"
                    >
                      <span
                        className={`font-mono-tabular text-[12px] font-bold leading-none ${
                          isHoliday
                            ? 'text-amber-800'
                            : d.isWeekend
                            ? 'text-sky-800'
                            : 'text-slate-900'
                        }`}
                      >
                        {d.day}
                      </span>
                      <span
                        className={`text-[10px] font-medium mt-0.5 leading-none ${
                          isHoliday
                            ? 'text-amber-700'
                            : d.isWeekend
                            ? 'text-sky-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {isHoliday ? 'празд' : d.weekdayShort}
                      </span>
                      {(hasOverride || isCustom) && (
                        <span className="mt-0.5 text-[9px] font-mono-tabular font-bold text-amber-700 leading-none">
                          {gTarget}+{kTarget}
                        </span>
                      )}
                    </button>

                    {activeDayPopover === d.day && (
                      <div
                        className={`fixed sm:absolute left-1/2 -translate-x-1/2 sm:translate-x-0 top-24 sm:top-full mt-1 z-40 w-64 bg-white border border-slate-300 rounded-xl shadow-xl p-3 text-left ${
                          d.day > 18 ? 'sm:right-0 sm:left-auto' : 'sm:left-0'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display font-bold text-xs text-slate-900">
                            {isHoliday
                              ? '1 января — выходной'
                              : `План на ${d.day} (${d.weekdayShort})`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveDayPopover(null)}
                            className="text-xs text-slate-500 hover:text-slate-900 px-1.5 py-0.5"
                          >
                            ✕
                          </button>
                        </div>

                        {isHoliday ? (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Раз в год 1 января — общий выходной. Автосоставление не назначает смены в этот день.
                          </p>
                        ) : (
                          <>
                            {(['gorkogo', 'korona'] as StoreId[]).map((stId) => {
                              const current = getTargetStaffing(schedule, d.day, stId);
                              return (
                                <div key={stId} className="mb-2.5 last:mb-0">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 mb-1">
                                    <span
                                      className="w-2.5 h-2.5 rounded-sm border border-slate-400"
                                      style={{ backgroundColor: stores[stId].colorHex }}
                                    />
                                    {stores[stId].shortName}
                                  </div>
                                  <div className="grid grid-cols-3 gap-1">
                                    {([1, 2, 3] as const).map((cnt) => (
                                      <button
                                        key={cnt}
                                        type="button"
                                        onClick={() =>
                                          onDayOverrideChange(d.day, {
                                            ...schedule.dayOverrides[d.day],
                                            [stId]: cnt,
                                          })
                                        }
                                        className={`py-1.5 rounded text-[11px] font-semibold border transition-colors ${
                                          current === cnt
                                            ? 'bg-slate-900 text-white border-slate-900'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                                        }`}
                                      >
                                        {cnt} чел
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}

                            {hasOverride && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDayOverrideChange(d.day, null);
                                  setActiveDayPopover(null);
                                }}
                                className="mt-2 w-full py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg bg-slate-50"
                              >
                                Сбросить к стандарту ({schedule.defaultStaffing.gorkogo}+
                                {schedule.defaultStaffing.korona})
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </th>
                );
              })}

              <th
                scope="col"
                className="border-l border-slate-300 bg-slate-100 px-2 py-2 text-center font-display font-bold text-slate-900 min-w-[56px]"
              >
                Итого
              </th>
              <th
                scope="col"
                className="border-l border-slate-200 bg-slate-100 px-2 py-2 text-center font-display font-bold text-slate-700 min-w-[68px]"
                title="Нажмите, чтобы изменить норму часов месяца"
              >
                {editingNorm ? (
                  <input
                    type="number"
                    min={1}
                    max={300}
                    autoFocus
                    value={normDraft}
                    onChange={(e) => setNormDraft(e.target.value)}
                    onBlur={() => {
                      const val = Number(normDraft);
                      if (!Number.isNaN(val) && val > 0) onNormChange(val);
                      setEditingNorm(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = Number(normDraft);
                        if (!Number.isNaN(val) && val > 0) onNormChange(val);
                        setEditingNorm(false);
                      }
                    }}
                    className="w-12 px-1 py-0.5 text-center font-mono-tabular text-xs border border-slate-400 rounded bg-white"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingNorm(true)}
                    className="hover:underline cursor-pointer leading-tight"
                  >
                    <div>Норма</div>
                    <div className="font-mono-tabular text-[10px] font-semibold text-slate-500">
                      {schedule.normHours} ч
                    </div>
                  </button>
                )}
              </th>
            </tr>
          </thead>

          <tbody>
            {employees.map((emp) => {
              const stats = getEmployeeStats(schedule, emp.id, days.length);
              const diffFromAvg = stats.totalHours - avgHours;

              return (
                <tr
                  key={emp.id}
                  className="border-b border-slate-200 hover:bg-slate-50/80 transition-colors"
                >
                  <td
                    className={`sticky left-0 z-10 border-r border-slate-300 px-2.5 sm:px-3 py-1.5 ${
                      emp.isFired ? 'bg-red-50/70' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="hidden sm:block font-medium text-slate-900 truncate max-w-[210px]">
                          {emp.fullName}
                        </div>
                        <div className="sm:hidden font-medium text-slate-900 truncate max-w-[104px]">
                          {getShortEmployeeName(emp.fullName)}
                        </div>
                      </div>
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-slate-400 shrink-0"
                        style={{ backgroundColor: stores[emp.defaultStore].colorHex }}
                        title={`Основная точка: ${stores[emp.defaultStore].shortName}`}
                      />
                    </div>
                  </td>

                  {days.map((d) => {
                    const cell = schedule.cells[emp.id]?.[d.day];
                    const appearance = renderCellAppearance(cell, stores);

                    return (
                      <td
                        key={d.day}
                        style={{ backgroundColor: appearance.bg }}
                        title={appearance.title}
                        onMouseDown={() => {
                          if (brush.type !== 'menu') {
                            setIsDragging(true);
                            onPaintCell(emp.id, d.day);
                          }
                        }}
                        onMouseEnter={() => {
                          if (isDragging && brush.type !== 'menu') {
                            onPaintCell(emp.id, d.day);
                          }
                        }}
                        onClick={() => {
                          if (brush.type === 'menu') {
                            onCellClick(emp.id, d.day);
                          }
                        }}
                        className={`border-r border-slate-200/90 h-[36px] text-center align-middle cursor-pointer transition-opacity hover:opacity-85 ${
                          d.isWeekend && (!cell || cell.status === 'off_optional')
                            ? 'bg-sky-50/25'
                            : ''
                        }`}
                      >
                        <span
                          className={`font-mono-tabular text-[13px] leading-none block ${appearance.textClass}`}
                        >
                          {appearance.label}
                        </span>
                      </td>
                    );
                  })}

                  <td
                    className={`border-l border-slate-300 px-2 py-1.5 text-center ${
                      stats.maxConsecutiveStreak >= 6 ? 'bg-red-50' : 'bg-slate-50/90'
                    }`}
                    title={
                      stats.maxConsecutiveStreak >= 6
                        ? `Внимание: ${stats.maxConsecutiveStreak} рабочих дней подряд`
                        : `Максимум подряд: ${stats.maxConsecutiveStreak} дн.`
                    }
                  >
                    <div className="font-mono-tabular font-bold text-[13px] text-slate-900 leading-none">
                      {stats.totalHours}
                    </div>
                    <div
                      className={`font-mono-tabular text-[10px] mt-0.5 leading-none ${
                        stats.maxConsecutiveStreak >= 6
                          ? 'text-red-700 font-bold'
                          : 'text-slate-500'
                      }`}
                    >
                      {stats.maxConsecutiveStreak >= 6
                        ? `${stats.maxConsecutiveStreak} подряд!`
                        : `${stats.totalShifts} см`}
                    </div>
                  </td>

                  <td className="border-l border-slate-200 bg-white px-2 py-1.5 text-center">
                    <div className="font-mono-tabular text-[11px] text-slate-600 leading-none">
                      {Math.round(schedule.normHours * emp.rate)} ч
                    </div>
                    {!emp.isFired && (
                      <div
                        className={`font-mono-tabular text-[10px] mt-0.5 leading-none font-semibold ${
                          Math.abs(diffFromAvg) <= 6
                            ? 'text-emerald-700'
                            : diffFromAvg > 0
                            ? 'text-amber-700'
                            : 'text-sky-700'
                        }`}
                        title="Отклонение от среднего по команде"
                      >
                        {diffFromAvg > 0 ? `+${diffFromAvg}` : diffFromAvg} ср
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}

            {(['gorkogo', 'korona'] as StoreId[]).map((storeId, idx) => {
              const store = stores[storeId];
              return (
                <tr
                  key={storeId}
                  className={`${
                    idx === 0 ? 'border-t-2 border-slate-300' : 'border-t border-slate-200'
                  } bg-slate-50`}
                >
                  <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-300 px-2.5 sm:px-3 py-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-slate-400 shrink-0"
                        style={{ backgroundColor: store.colorHex }}
                      />
                      <span className="truncate">{store.shortName}</span>
                    </div>
                  </td>

                  {days.map((d) => {
                    const isHoliday = isStoreHoliday(schedule.month, d.day);
                    const cov = getDayCoverage(schedule, activeEmployees, d.day)[storeId];
                    const isShort = !isHoliday && cov.count < cov.target;
                    const isOver = cov.count > cov.target;
                    return (
                      <td
                        key={d.day}
                        title={
                          isHoliday
                            ? '1 января — праздничный выходной у всех'
                            : `${store.shortName}, ${d.day} (${d.weekdayShort}): выходят ${cov.count} из ${cov.target}`
                        }
                        className={`border-r border-slate-200 py-1 text-center font-mono-tabular text-[11px] font-bold ${
                          isHoliday && cov.count === 0
                            ? 'bg-amber-50 text-amber-800'
                            : isShort
                            ? 'bg-red-100 text-red-700'
                            : isOver
                            ? 'bg-amber-100 text-amber-800'
                            : 'text-emerald-800 bg-emerald-50/50'
                        }`}
                      >
                        {isHoliday && cov.count === 0 ? 'вых' : `${cov.count}/${cov.target}`}
                      </td>
                    );
                  })}

                  <td
                    colSpan={2}
                    className="border-l border-slate-300 bg-slate-50 px-2 py-1 text-center text-[10px] text-slate-500"
                  >
                    покрытие
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
