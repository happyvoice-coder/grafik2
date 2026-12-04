import React, { useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import { Employee, ShiftCell, StoreConfig, StoreId } from '../types/schedule';
import { DayMeta } from '../utils/dateUtils';

interface CellEditorModalProps {
  employee: Employee;
  dayMeta: DayMeta;
  monthTitle: string;
  cell: ShiftCell | undefined;
  stores: Record<StoreId, StoreConfig>;
  onSave: (nextCell: ShiftCell | undefined) => void;
  onClose: () => void;
}

export const CellEditorModal: React.FC<CellEditorModalProps> = ({
  employee,
  dayMeta,
  monthTitle,
  cell,
  stores,
  onSave,
  onClose,
}) => {
  const [customHours, setCustomHours] = useState<string>(
    cell?.status === 'work' && cell.hours ? String(cell.hours) : dayMeta.isWeekend ? '8' : '9'
  );
  const [locked, setLocked] = useState<boolean>(
    cell?.status === 'work' ? cell.locked !== false : true
  );

  const assignWork = (store: StoreId, hours: number) => {
    const cleanHours = Math.max(1, Math.min(24, Math.round(hours)));
    onSave({
      status: 'work',
      store,
      hours: cleanHours,
      locked,
    });
  };

  const parsedCustom = Number(customHours);
  const validCustom = !Number.isNaN(parsedCustom) && parsedCustom >= 1 && parsedCustom <= 24;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              {dayMeta.day} · {dayMeta.weekdayShort} · {monthTitle}
            </p>
            <h3 className="text-base font-semibold text-slate-900 truncate mt-0.5">
              {employee.fullName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {(['gorkogo', 'korona'] as StoreId[]).map((storeId) => {
            const store = stores[storeId];
            const isPrimary = employee.defaultStore === storeId;
            return (
              <div key={storeId} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 flex items-center gap-2">
                    <span
                      className="inline-block w-3 h-3 rounded-sm border border-slate-400"
                      style={{ backgroundColor: store.colorHex }}
                    />
                    {store.shortName}
                  </span>
                  {isPrimary && (
                    <span className="text-slate-500">Основная точка</span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { h: 9, label: '9 ч', sub: 'с 10:00' },
                    { h: 7, label: '7 ч', sub: 'к 12:00' },
                    { h: 8, label: '8 ч', sub: 'сб–вс' },
                  ].map((opt) => {
                    const isSelected =
                      cell?.status === 'work' &&
                      cell.store === storeId &&
                      cell.hours === opt.h;
                    return (
                      <button
                        key={opt.h}
                        type="button"
                        onClick={() => assignWork(storeId, opt.h)}
                        style={{
                          backgroundColor: isSelected ? store.colorHex : store.lightBgHex,
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-all ${
                          isSelected
                            ? 'border-slate-900 ring-1 ring-slate-900 font-semibold'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <div className="text-sm font-mono-tabular font-bold text-slate-900">
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-slate-600">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <label className="block text-xs font-medium text-slate-600">
              Своё количество часов (например, 4 или 10 ч)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={24}
                value={customHours}
                onChange={(e) => setCustomHours(e.target.value)}
                className="w-20 h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono-tabular font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                disabled={!validCustom}
                onClick={() => validCustom && assignWork('gorkogo', parsedCustom)}
                style={{ backgroundColor: stores.gorkogo.colorHex }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:border-slate-900 disabled:opacity-40 whitespace-nowrap"
              >
                М. Горького ({validCustom ? parsedCustom : '—'}ч)
              </button>
              <button
                type="button"
                disabled={!validCustom}
                onClick={() => validCustom && assignWork('korona', parsedCustom)}
                style={{ backgroundColor: stores.korona.colorHex }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:border-slate-900 disabled:opacity-40 whitespace-nowrap"
              >
                ТЦ Корона ({validCustom ? parsedCustom : '—'}ч)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              {locked ? (
                <Lock className="w-4 h-4 text-slate-700 shrink-0" />
              ) : (
                <Unlock className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span>Закрепить смену (автозаполнение не изменит)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextLocked = !locked;
                setLocked(nextLocked);
                if (cell?.status === 'work') {
                  onSave({ ...cell, locked: nextLocked });
                }
              }}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                locked
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
            >
              {locked ? 'Закреплена' : 'Авто'}
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <span className="block text-xs font-medium text-slate-600">
              Выходной или особый статус
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSave({ status: 'off_mandatory' })}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  cell?.status === 'off_mandatory'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-slate-200'
                    : 'border-slate-200 hover:border-slate-400 bg-slate-100'
                }`}
              >
                <span className="w-6 h-6 rounded bg-gray-400 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  В
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Обязательный выходной
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSave(undefined)}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  !cell || cell.status === 'off_optional'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-white'
                    : 'border-slate-200 hover:border-slate-400 bg-white'
                }`}
              >
                <span className="w-6 h-6 rounded border border-slate-300 bg-white text-slate-400 text-xs font-bold flex items-center justify-center shrink-0">
                  —
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Свободный выходной
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSave({ status: 'sick' })}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  cell?.status === 'sick'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-yellow-100'
                    : 'border-slate-200 hover:border-slate-400 bg-yellow-50/70'
                }`}
              >
                <span className="w-6 h-6 rounded bg-yellow-400 text-slate-900 text-xs font-bold flex items-center justify-center shrink-0">
                  Б
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Больничный
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSave({ status: 'vacation' })}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  cell?.status === 'vacation'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-lime-100'
                    : 'border-slate-200 hover:border-slate-400 bg-lime-50/70'
                }`}
              >
                <span className="w-6 h-6 rounded bg-lime-500 text-slate-900 text-xs font-bold flex items-center justify-center shrink-0">
                  О
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Отпуск
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSave({ status: 'question' })}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  cell?.status === 'question'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-amber-50'
                    : 'border-slate-200 hover:border-slate-400 bg-white'
                }`}
              >
                <span className="w-6 h-6 rounded border border-amber-400 bg-amber-50 text-amber-800 text-xs font-bold flex items-center justify-center shrink-0">
                  ?
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Под вопросом
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSave({ status: 'fired' })}
                className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                  cell?.status === 'fired'
                    ? 'border-slate-900 ring-1 ring-slate-900 bg-red-100'
                    : 'border-slate-200 hover:border-slate-400 bg-red-50/60'
                }`}
              >
                <span className="w-6 h-6 rounded bg-red-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  У
                </span>
                <span className="text-xs font-medium text-slate-800 leading-tight">
                  Уволен
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
