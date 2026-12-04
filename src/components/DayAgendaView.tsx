import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  Employee,
  MonthSchedule,
  ShiftCell,
  StoreConfig,
  StoreId,
  StoreStaffing,
} from '../types/schedule';
import { DayMeta } from '../utils/dateUtils';
import { getDayCoverage, getTargetStaffing, isStoreHoliday } from '../utils/scheduler';

interface DayAgendaViewProps {
  schedule: MonthSchedule;
  days: DayMeta[];
  employees: Employee[];
  stores: Record<StoreId, StoreConfig>;
  onCellClick: (employeeId: string, day: number) => void;
  onQuickSetCell: (employeeId: string, day: number, nextCell: ShiftCell | undefined) => void;
  onDayOverrideChange: (day: number, override: Partial<StoreStaffing> | null) => void;
}

const STATUS_LABELS: Record<string, { text: string; badgeClass: string }> = {
  off_mandatory: { text: 'Обязательный выходной (В)', badgeClass: 'bg-gray-200 text-slate-800' },
  sick: { text: 'Больничный (Б)', badgeClass: 'bg-yellow-200 text-slate-900' },
  vacation: { text: 'Отпуск (О)', badgeClass: 'bg-lime-200 text-slate-900' },
  fired: { text: 'Уволен (У)', badgeClass: 'bg-red-200 text-red-900' },
  question: { text: 'Под вопросом (?)', badgeClass: 'bg-amber-100 text-amber-900' },
};

export const DayAgendaView: React.FC<DayAgendaViewProps> = ({
  schedule,
  days,
  employees,
  stores,
  onCellClick,
  onQuickSetCell,
  onDayOverrideChange,
}) => {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const currentDay = Math.min(selectedDay, days.length);
  const dayMeta = days[currentDay - 1];
  const activeEmployees = employees.filter((e) => !e.isFired);
  const coverage = getDayCoverage(schedule, activeEmployees, currentDay);

  const unassignedEmployees = employees.filter((emp) => {
    const cell = schedule.cells[emp.id]?.[currentDay];
    return !cell || cell.status !== 'work';
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <button
            type="button"
            disabled={currentDay <= 1}
            onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Предыдущий день"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-center">
            <span className="font-display font-bold text-base text-slate-900">
              {dayMeta.day} число · {dayMeta.weekdayShort}
            </span>
            <span className="text-xs text-slate-500 ml-2">
              {dayMeta.isWeekend ? 'Выходной (8 ч)' : 'Будний день (9 ч / 7 ч)'}
            </span>
          </div>
          <button
            type="button"
            disabled={currentDay >= days.length}
            onClick={() => setSelectedDay((d) => Math.min(days.length, d + 1))}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Следующий день"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 schedule-scroll">
          {days.map((d) => {
            const cov = getDayCoverage(schedule, activeEmployees, d.day);
            const hasIssue =
              cov.gorkogo.count < cov.gorkogo.target ||
              cov.korona.count < cov.korona.target;
            const isActive = d.day === currentDay;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => setSelectedDay(d.day)}
                className={`min-w-[42px] h-11 rounded-lg border flex flex-col items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : hasIssue
                    ? 'bg-red-50 text-red-800 border-red-200 hover:border-red-400'
                    : d.isWeekend
                    ? 'bg-sky-50/70 text-sky-900 border-sky-200 hover:border-sky-400'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                }`}
              >
                <span className="font-mono-tabular text-xs font-bold leading-none">
                  {d.day}
                </span>
                <span
                  className={`text-[10px] leading-none mt-1 ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {d.weekdayShort}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {isStoreHoliday(schedule.month, currentDay) && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 font-medium">
          1 января — общий праздничный выходной. Торговые точки не работают, смены не назначаются.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(['gorkogo', 'korona'] as StoreId[]).map((storeId) => {
          const store = stores[storeId];
          const cov = coverage[storeId];
          const target = getTargetStaffing(schedule, currentDay, storeId);
          const isShort = cov.count < target;

          return (
            <div
              key={storeId}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div
                className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3"
                style={{ backgroundColor: store.lightBgHex }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm border border-slate-400 shrink-0"
                      style={{ backgroundColor: store.colorHex }}
                    />
                    <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                      {store.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {dayMeta.isWeekend ? store.weekendHours : store.weekdayHours}
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full p-1 shrink-0">
                  {([1, 2, 3] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() =>
                        onDayOverrideChange(currentDay, {
                          ...schedule.dayOverrides[currentDay],
                          [storeId]: cnt,
                        })
                      }
                      className={`w-7 h-7 rounded-full text-xs font-mono-tabular font-bold transition-colors flex items-center justify-center ${
                        target === cnt
                          ? 'bg-slate-900 text-white border-2 border-slate-900'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500">Выходят на смену</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      isShort ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {cov.count} из {target} чел.
                  </span>
                </div>

                {cov.employeeIds.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    На эту точку пока никто не назначен
                  </div>
                ) : (
                  cov.employeeIds.map((empId) => {
                    const emp = employees.find((e) => e.id === empId);
                    const cell = schedule.cells[empId]?.[currentDay];
                    if (!emp || !cell) return null;
                    const isSub = emp.defaultStore !== storeId;

                    return (
                      <div
                        key={empId}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {emp.fullName}
                          </div>
                          {isSub && (
                            <div className="text-[11px] text-slate-500">
                              Подмена (основная: {stores[emp.defaultStore].shortName})
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onCellClick(empId, currentDay)}
                            style={{ backgroundColor: store.colorHex }}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-300 font-mono-tabular text-sm font-bold text-slate-900 hover:border-slate-900"
                          >
                            {cell.hours} ч
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickSetCell(empId, currentDay, undefined)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs text-slate-500 hover:text-red-600 hover:border-red-200 bg-white"
                          >
                            Убрать
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="font-display font-bold text-sm text-slate-900 mb-3">
          Выходные и статусы на {dayMeta.day} число
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {unassignedEmployees.map((emp) => {
            const cell = schedule.cells[emp.id]?.[currentDay];
            const statusInfo = cell ? STATUS_LABELS[cell.status] : null;
            return (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {emp.fullName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {statusInfo ? (
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-medium ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.text}
                      </span>
                    ) : (
                      <span>Свободный выходной · {stores[emp.defaultStore].shortName}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCellClick(emp.id, currentDay)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-slate-900 text-xs font-medium text-slate-700 flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Изм.
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
