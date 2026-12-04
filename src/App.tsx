import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileSpreadsheet,
  Image as ImageIcon,
  Paintbrush,
  Table2,
  Wand2,
} from 'lucide-react';
import { CellEditorModal } from './components/CellEditorModal';
import { DayAgendaView } from './components/DayAgendaView';
import { EmployeesView } from './components/EmployeesView';
import { ScheduleGrid } from './components/ScheduleGrid';
import { SettingsView } from './components/SettingsView';
import { createEmptyMonthSchedule } from './data/initialData';
import {
  AppState,
  BrushMode,
  Employee,
  MonthSchedule,
  SchedulerOptions,
  ShiftCell,
  StoreConfig,
  StoreId,
  StoreStaffing,
} from './types/schedule';
import { getMonthDays, getMonthTitle, stepMonth } from './utils/dateUtils';
import { exportScheduleToExcel, exportScheduleToPng } from './utils/exporters';
import { generateAutoSchedule } from './utils/scheduler';
import { loadAppState, resetAppState, saveAppState } from './utils/storage';

type MainTab = 'schedule' | 'employees' | 'settings';
type ScheduleSubView = 'grid' | 'agenda';

interface EditingTarget {
  employeeId: string;
  day: number;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<MainTab>('schedule');
  const [subView, setSubView] = useState<ScheduleSubView>('grid');
  const [brush, setBrush] = useState<BrushMode>({ type: 'menu' });
  const [editingTarget, setEditingTarget] = useState<EditingTarget | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [confirmClearAuto, setConfirmClearAuto] = useState(false);
  const [autoRecalc, setAutoRecalc] = useState(true);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const activeSchedule: MonthSchedule = useMemo(() => {
    const found = state.months[state.activeMonthKey];
    if (found) return found;
    const keys = Object.keys(state.months).sort();
    if (keys.length > 0) return state.months[keys[0]];
    return createEmptyMonthSchedule(2026, 11);
  }, [state.months, state.activeMonthKey]);

  const days = useMemo(
    () => getMonthDays(activeSchedule.year, activeSchedule.month),
    [activeSchedule.year, activeSchedule.month]
  );

  const monthTitle = useMemo(
    () => getMonthTitle(activeSchedule.year, activeSchedule.month),
    [activeSchedule.year, activeSchedule.month]
  );

  const sortedMonthKeys = useMemo(() => Object.keys(state.months).sort(), [state.months]);

  const updateActiveMonth = (updater: (prev: MonthSchedule) => MonthSchedule) => {
    setState((prev) => {
      const current = prev.months[activeSchedule.key] ?? activeSchedule;
      return {
        ...prev,
        months: {
          ...prev.months,
          [current.key]: updater(current),
        },
      };
    });
  };

  const navigateMonth = (delta: number) => {
    const next = stepMonth(activeSchedule.year, activeSchedule.month, delta);
    setState((prev) => {
      const exists = Boolean(prev.months[next.key]);
      return {
        ...prev,
        activeMonthKey: next.key,
        months: exists
          ? prev.months
          : {
              ...prev.months,
              [next.key]: createEmptyMonthSchedule(
                next.year,
                next.month,
                activeSchedule.defaultStaffing
              ),
            },
      };
    });
    setStatusBanner(null);
  };

  const selectMonthKey = (key: string) => {
    setState((prev) => ({ ...prev, activeMonthKey: key }));
    setStatusBanner(null);
  };

  const applyAutoResultBanner = (
    result: ReturnType<typeof generateAutoSchedule>,
    targetTitle: string
  ) => {
    if (result.understaffedDays.length === 0) {
      setStatusBanner({
        type: 'success',
        text: `График на ${targetTitle} составлен (назначено смен: ${result.filledCount}, максимум 5 подряд). Все точки закрыты.`,
      });
    } else {
      const sample = result.understaffedDays
        .slice(0, 4)
        .map(
          (u) =>
            `${u.day} (${state.stores[u.store].shortName}: ${u.actual}/${u.target})`
        )
        .join(', ');
      const extra =
        result.understaffedDays.length > 4
          ? ` и ещё ${result.understaffedDays.length - 4}`
          : '';
      setStatusBanner({
        type: 'warning',
        text: `График составлен (назначено: ${result.filledCount}), но не хватило людей на дни: ${sample}${extra}.`,
      });
    }
  };

  const setCellValue = (employeeId: string, day: number, nextCell: ShiftCell | undefined) => {
    const isProtectedEdit =
      nextCell?.status === 'off_mandatory' ||
      nextCell?.status === 'sick' ||
      nextCell?.status === 'vacation' ||
      nextCell?.status === 'fired';

    const prevRow = { ...(activeSchedule.cells[employeeId] ?? {}) };
    if (!nextCell || nextCell.status === 'off_optional') {
      delete prevRow[day];
    } else {
      prevRow[day] = nextCell;
    }
    const updated: MonthSchedule = {
      ...activeSchedule,
      cells: {
        ...activeSchedule.cells,
        [employeeId]: prevRow,
      },
    };

    if (autoRecalc && isProtectedEdit) {
      const result = generateAutoSchedule(
        updated,
        state.employees,
        state.schedulerOptions
      );
      updateActiveMonth(() => result.schedule);
      applyAutoResultBanner(result, monthTitle);
    } else {
      updateActiveMonth(() => updated);
    }
  };

  const applyBrushToCell = (employeeId: string, day: number) => {
    if (brush.type === 'menu') return;
    if (brush.type === 'off_optional') {
      setCellValue(employeeId, day, undefined);
    } else if (brush.type === 'work') {
      setCellValue(employeeId, day, {
        status: 'work',
        store: brush.store,
        hours: brush.hours,
        locked: true,
      });
    } else {
      setCellValue(employeeId, day, { status: brush.type });
    }
  };

  const handleAutoGenerate = (forceRebuildAll = false) => {
    const result = generateAutoSchedule(activeSchedule, state.employees, {
      ...state.schedulerOptions,
      preserveManualShifts: forceRebuildAll
        ? false
        : state.schedulerOptions.preserveManualShifts,
    });
    updateActiveMonth(() => result.schedule);
    setActiveTab('schedule');
    applyAutoResultBanner(result, monthTitle);
  };

  const handleClearSchedule = (mode: 'auto' | 'shifts' | 'entire') => {
    updateActiveMonth((prev) => {
      if (mode === 'entire') {
        return {
          ...prev,
          dayOverrides: {},
          cells: {},
        };
      }
      const nextCells: Record<string, Record<number, ShiftCell>> = {};
      for (const emp of state.employees) {
        const src = prev.cells[emp.id] ?? {};
        const dst: Record<number, ShiftCell> = {};
        for (const [dStr, cell] of Object.entries(src)) {
          const d = Number(dStr);
          if (
            cell.status === 'off_mandatory' ||
            cell.status === 'sick' ||
            cell.status === 'vacation' ||
            cell.status === 'fired'
          ) {
            dst[d] = cell;
          } else if (mode === 'auto' && cell.status === 'work' && cell.locked) {
            dst[d] = cell;
          }
        }
        nextCells[emp.id] = dst;
      }
      return { ...prev, cells: nextCells };
    });
    setConfirmClearAuto(false);
    setStatusBanner({
      type: 'success',
      text:
        mode === 'entire'
          ? `Весь график на ${monthTitle} полностью очищен.`
          : mode === 'shifts'
          ? 'Все рабочие смены очищены. Обязательные выходные (В), больничные и отпуска сохранены.'
          : 'Автоматически подобранные смены очищены. Ваши ручные отметки сохранены.',
    });
  };

  const handleDayOverrideChange = (day: number, override: Partial<StoreStaffing> | null) => {
    const nextOverrides = { ...activeSchedule.dayOverrides };
    if (override === null) {
      delete nextOverrides[day];
    } else {
      nextOverrides[day] = override;
    }
    const updated: MonthSchedule = {
      ...activeSchedule,
      dayOverrides: nextOverrides,
    };

    if (autoRecalc) {
      const result = generateAutoSchedule(
        updated,
        state.employees,
        state.schedulerOptions
      );
      updateActiveMonth(() => result.schedule);
      applyAutoResultBanner(result, monthTitle);
    } else {
      updateActiveMonth(() => updated);
    }
  };

  const handleAddEmployee = (fullName: string, defaultStore: StoreId, rate: number) => {
    const newEmp: Employee = {
      id: `emp-${Date.now()}`,
      fullName,
      defaultStore,
      rate,
    };
    setState((prev) => ({
      ...prev,
      employees: [...prev.employees, newEmp],
    }));
  };

  const handleUpdateEmployee = (id: string, patch: Partial<Employee>) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleMoveEmployee = (id: string, dir: -1 | 1) => {
    setState((prev) => {
      const idx = prev.employees.findIndex((e) => e.id === id);
      if (idx < 0) return prev;
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.employees.length) return prev;
      const copy = [...prev.employees];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...prev, employees: copy };
    });
  };

  const handleDeleteEmployee = (id: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
    }));
  };

  const handleUpdateStore = (id: StoreId, patch: Partial<StoreConfig>) => {
    setState((prev) => ({
      ...prev,
      stores: {
        ...prev.stores,
        [id]: { ...prev.stores[id], ...patch },
      },
    }));
  };

  const handleUpdateSchedulerOptions = (patch: Partial<SchedulerOptions>) => {
    setState((prev) => ({
      ...prev,
      schedulerOptions: { ...prev.schedulerOptions, ...patch },
    }));
  };

  const editingEmployee = editingTarget
    ? state.employees.find((e) => e.id === editingTarget.employeeId)
    : undefined;
  const editingDayMeta = editingTarget ? days[editingTarget.day - 1] : undefined;

  const brushOptions: Array<{
    id: string;
    label: string;
    mode: BrushMode;
    swatch?: string;
  }> = [
    { id: 'menu', label: 'Меню по клику', mode: { type: 'menu' } },
    {
      id: 'off_mandatory',
      label: 'В · Обязат. вых.',
      mode: { type: 'off_mandatory' },
      swatch: '#9CA3AF',
    },
    {
      id: 'off_optional',
      label: 'Белый · Свободный',
      mode: { type: 'off_optional' },
      swatch: '#FFFFFF',
    },
    {
      id: 'g9',
      label: 'Горького 9ч',
      mode: { type: 'work', store: 'gorkogo', hours: 9 },
      swatch: state.stores.gorkogo.colorHex,
    },
    {
      id: 'g7',
      label: 'Горького 7ч',
      mode: { type: 'work', store: 'gorkogo', hours: 7 },
      swatch: state.stores.gorkogo.colorHex,
    },
    {
      id: 'g8',
      label: 'Горького 8ч',
      mode: { type: 'work', store: 'gorkogo', hours: 8 },
      swatch: state.stores.gorkogo.colorHex,
    },
    {
      id: 'k9',
      label: 'Корона 9ч',
      mode: { type: 'work', store: 'korona', hours: 9 },
      swatch: state.stores.korona.colorHex,
    },
    {
      id: 'k7',
      label: 'Корона 7ч',
      mode: { type: 'work', store: 'korona', hours: 7 },
      swatch: state.stores.korona.colorHex,
    },
    {
      id: 'k8',
      label: 'Корона 8ч',
      mode: { type: 'work', store: 'korona', hours: 8 },
      swatch: state.stores.korona.colorHex,
    },
    { id: 'sick', label: 'Б · Больн.', mode: { type: 'sick' }, swatch: '#FACC15' },
    { id: 'vac', label: 'О · Отпуск', mode: { type: 'vacation' }, swatch: '#84CC16' },
  ];

  const isSameBrush = (a: BrushMode, b: BrushMode) => {
    if (a.type !== b.type) return false;
    if (a.type === 'work' && b.type === 'work') {
      return a.store === b.store && a.hours === b.hours;
    }
    return true;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          График смен
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {[
            { id: 'schedule' as const, label: 'График' },
            { id: 'employees' as const, label: 'Сотрудники' },
            { id: 'settings' as const, label: 'Правила и точки' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => handleAutoGenerate(false)}
            className="h-9 px-3.5 sm:px-4 rounded-lg bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="w-4 h-4 shrink-0" />
            <span>Составить график</span>
          </button>
        </div>
      </header>

      <div className="md:hidden bg-white border-b border-slate-200 px-4 flex items-center gap-5 overflow-x-auto">
        {[
          { id: 'schedule' as const, label: 'График' },
          { id: 'employees' as const, label: 'Сотрудники' },
          { id: 'settings' as const, label: 'Правила и точки' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {activeTab === 'schedule' && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => navigateMonth(-1)}
                      className="h-8 w-8 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                      aria-label="Предыдущий месяц"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2.5 font-display font-bold text-sm text-slate-900 whitespace-nowrap min-w-[130px] text-center">
                      {monthTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateMonth(1)}
                      className="h-8 w-8 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                      aria-label="Следующий месяц"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="hidden lg:flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                    {sortedMonthKeys.map((k) => {
                      const m = state.months[k];
                      const active = k === activeSchedule.key;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => selectMonthKey(k)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs font-semibold'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {getMonthTitle(m.year, m.month)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center bg-slate-100 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSubView('grid')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        subView === 'grid'
                          ? 'bg-white text-slate-900 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      Таблица
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubView('agenda')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        subView === 'agenda'
                          ? 'bg-white text-slate-900 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      По дням
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      exportScheduleToPng(activeSchedule, state.employees, state.stores)
                    }
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Картинка PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      exportScheduleToExcel(activeSchedule, state.employees, state.stores)
                    }
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAutoGenerate(true)}
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap"
                    title="Заново распределить все смены месяца с учётом В, Б, О и У"
                  >
                    Пересобрать всё
                  </button>

                  {confirmClearAuto ? (
                    <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => handleClearSchedule('auto')}
                        className="px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        Только авто
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearSchedule('shifts')}
                        className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        Все смены
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearSchedule('entire')}
                        className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        Весь график
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAuto(false)}
                        className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAuto(true)}
                      className="h-9 px-3 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Очистить</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-slate-500 font-medium">Людей в день:</span>
                  {(['gorkogo', 'korona'] as StoreId[]).map((storeId) => {
                    const st = state.stores[storeId];
                    const cur = activeSchedule.defaultStaffing[storeId];
                    return (
                      <div key={storeId} className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-slate-400"
                          style={{ backgroundColor: st.colorHex }}
                        />
                        <span className="font-medium text-slate-700">{st.shortName}:</span>
                        <div className="flex items-center gap-1 bg-slate-100 rounded-full p-1 border border-slate-200">
                          {([1, 2, 3] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => {
                                const nextStaffing = {
                                  ...activeSchedule.defaultStaffing,
                                  [storeId]: cnt,
                                };
                                if (autoRecalc) {
                                  const nextMonth: MonthSchedule = {
                                    ...activeSchedule,
                                    defaultStaffing: nextStaffing,
                                  };
                                  const result = generateAutoSchedule(
                                    nextMonth,
                                    state.employees,
                                    state.schedulerOptions
                                  );
                                  updateActiveMonth(() => result.schedule);
                                  applyAutoResultBanner(result, monthTitle);
                                } else {
                                  updateActiveMonth((prev) => ({
                                    ...prev,
                                    defaultStaffing: nextStaffing,
                                  }));
                                }
                              }}
                              className={`w-7 h-7 rounded-full font-mono-tabular text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                                cur === cnt
                                  ? 'bg-slate-900 text-white border-2 border-slate-900'
                                  : 'bg-white text-slate-700 border border-slate-300 hover:border-slate-500'
                              }`}
                            >
                              {cnt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setAutoRecalc((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    autoRecalc
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {autoRecalc
                    ? 'Автосоставление при отметке В: Вкл'
                    : 'Автосоставление при отметке В: Выкл'}
                </button>
              </div>

              {subView === 'grid' && (
                <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-0.5 schedule-scroll">
                  <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5 shrink-0 mr-1">
                    <Paintbrush className="w-3.5 h-3.5" />
                    Кисть:
                  </span>
                  {brushOptions.map((opt) => {
                    const active = isSameBrush(brush, opt.mode);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBrush(opt.mode)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {opt.swatch && (
                          <span
                            className="w-3 h-3 rounded-sm border border-slate-400 shrink-0"
                            style={{ backgroundColor: opt.swatch }}
                          />
                        )}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {statusBanner && (
              <div
                className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-4 ${
                  statusBanner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <span>{statusBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setStatusBanner(null)}
                  className="text-xs font-semibold opacity-70 hover:opacity-100 shrink-0"
                >
                  Скрыть
                </button>
              </div>
            )}

            {subView === 'grid' ? (
              <ScheduleGrid
                schedule={activeSchedule}
                days={days}
                employees={state.employees}
                stores={state.stores}
                brush={brush}
                onCellClick={(employeeId, day) => setEditingTarget({ employeeId, day })}
                onPaintCell={applyBrushToCell}
                onDayOverrideChange={handleDayOverrideChange}
                onNormChange={(normHours) =>
                  updateActiveMonth((prev) => ({ ...prev, normHours }))
                }
              />
            ) : (
              <DayAgendaView
                schedule={activeSchedule}
                days={days}
                employees={state.employees}
                stores={state.stores}
                onCellClick={(employeeId, day) => setEditingTarget({ employeeId, day })}
                onQuickSetCell={setCellValue}
                onDayOverrideChange={handleDayOverrideChange}
              />
            )}

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-gray-400 text-slate-900 font-bold flex items-center justify-center text-[11px] border border-slate-400">
                    В
                  </span>
                  <span className="text-slate-700">обязательный выходной</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-white border border-slate-300 text-slate-400 font-bold flex items-center justify-center text-[11px]">
                    —
                  </span>
                  <span className="text-slate-700">необязательный выходной</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-yellow-400 text-slate-900 font-bold flex items-center justify-center text-[11px] border border-yellow-500">
                    Б
                  </span>
                  <span className="text-slate-700">больничный</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-lime-500 text-slate-900 font-bold flex items-center justify-center text-[11px] border border-lime-600">
                    О
                  </span>
                  <span className="text-slate-700">отпуск</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-red-500 text-white font-bold flex items-center justify-center text-[11px] border border-red-600">
                    У
                  </span>
                  <span className="text-slate-700">уволен</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                {(['korona', 'gorkogo'] as StoreId[]).map((stId) => {
                  const st = state.stores[stId];
                  return (
                    <div key={stId} className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded border border-slate-400 shrink-0"
                        style={{ backgroundColor: st.colorHex }}
                      />
                      <div>
                        <span className="font-semibold text-slate-900">{st.name}</span>
                        <span className="text-slate-500 ml-2">
                          {st.weekdayHours} · {st.weekendHours}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'employees' && (
          <EmployeesView
            employees={state.employees}
            stores={state.stores}
            onAddEmployee={handleAddEmployee}
            onUpdateEmployee={handleUpdateEmployee}
            onMoveEmployee={handleMoveEmployee}
            onDeleteEmployee={handleDeleteEmployee}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            state={state}
            activeSchedule={activeSchedule}
            onUpdateStore={handleUpdateStore}
            onUpdateMonthStaffing={(defaultStaffing) =>
              updateActiveMonth((prev) => ({ ...prev, defaultStaffing }))
            }
            onUpdateNormHours={(normHours) =>
              updateActiveMonth((prev) => ({ ...prev, normHours }))
            }
            onUpdateSchedulerOptions={handleUpdateSchedulerOptions}
            onImportState={(next) => setState(next)}
            onResetState={() => setState(resetAppState())}
          />
        )}
      </main>

      {editingTarget && editingEmployee && editingDayMeta && (
        <CellEditorModal
          employee={editingEmployee}
          dayMeta={editingDayMeta}
          monthTitle={monthTitle}
          cell={activeSchedule.cells[editingEmployee.id]?.[editingDayMeta.day]}
          stores={state.stores}
          onSave={(nextCell) => {
            setCellValue(editingEmployee.id, editingDayMeta.day, nextCell);
            setEditingTarget(null);
          }}
          onClose={() => setEditingTarget(null)}
        />
      )}
    </div>
  );
}

export default App;
