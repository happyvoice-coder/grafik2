import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import {
  AppState,
  MonthSchedule,
  SchedulerOptions,
  StoreConfig,
  StoreId,
  StoreStaffing,
} from '../types/schedule';
import { exportBackupJson, parseBackupJson } from '../utils/exporters';

interface SettingsViewProps {
  state: AppState;
  activeSchedule: MonthSchedule;
  onUpdateStore: (id: StoreId, patch: Partial<StoreConfig>) => void;
  onUpdateMonthStaffing: (staffing: StoreStaffing) => void;
  onUpdateNormHours: (norm: number) => void;
  onUpdateSchedulerOptions: (patch: Partial<SchedulerOptions>) => void;
  onImportState: (nextState: AppState) => void;
  onResetState: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  activeSchedule,
  onUpdateStore,
  onUpdateMonthStaffing,
  onUpdateNormHours,
  onUpdateSchedulerOptions,
  onImportState,
  onResetState,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseBackupJson(String(reader.result ?? ''));
      if (parsed) {
        onImportState(parsed);
        setBackupMessage('Резервная копия успешно загружена.');
      } else {
        setBackupMessage('Не удалось прочитать файл. Проверьте формат JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display font-bold text-base text-slate-900">
            Штат на точках по умолчанию в этом месяце
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Выберите, сколько человек должно работать в день (1, 2 или 3). На отдельные дни можно менять штат кликом по числу в шапке таблицы.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['gorkogo', 'korona'] as StoreId[]).map((storeId) => {
            const store = state.stores[storeId];
            const current = activeSchedule.defaultStaffing[storeId];
            return (
              <div key={storeId} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-2.5">
                  <span
                    className="w-3 h-3 rounded-sm border border-slate-400"
                    style={{ backgroundColor: store.colorHex }}
                  />
                  {store.shortName}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() =>
                        onUpdateMonthStaffing({
                          ...activeSchedule.defaultStaffing,
                          [storeId]: cnt,
                        })
                      }
                      className={`h-9 rounded-lg text-xs font-semibold border transition-colors ${
                        current === cnt
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {cnt} чел.
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <label className="block text-xs font-semibold text-slate-800 mb-2.5">
              Норма часов в месяце
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={activeSchedule.normHours}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v) && v > 0) onUpdateNormHours(v);
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-tabular font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-display font-bold text-base text-slate-900">
          Правила автоматического составления
        </h2>

        <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={state.schedulerOptions.preserveManualShifts}
              onChange={(e) =>
                onUpdateSchedulerOptions({ preserveManualShifts: e.target.checked })
              }
              className="mt-1 w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Сохранять вручную выставленные смены
              </div>
              <div className="text-xs text-slate-500">
                Обязательные выходные (В), больничные (Б), отпуска (О) и увольнения (У) защищены всегда. Эта галочка дополнительно защищает рабочие смены, которые вы поставили сами.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={state.schedulerOptions.allowCrossStoreSub}
              onChange={(e) =>
                onUpdateSchedulerOptions({ allowCrossStoreSub: e.target.checked })
              }
              className="mt-1 w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Разрешать подмену на другую точку
              </div>
              <div className="text-xs text-slate-500">
                Если на одной точке не хватает людей (например, из-за больничного), программа поставит свободного сотрудника с другой точки.
              </div>
            </div>
          </label>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Максимум рабочих дней подряд
              </div>
              <div className="text-xs text-slate-500">
                После серии смен программа поставит выходной. 6 рабочих дней подряд строго запрещено.
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => onUpdateSchedulerOptions({ maxConsecutiveDays: num })}
                  className={`h-9 px-3 rounded-lg text-xs font-mono-tabular font-semibold border transition-colors ${
                    state.schedulerOptions.maxConsecutiveDays === num
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {num} дн.
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-display font-bold text-base text-slate-900">
          Торговые точки и штат
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['gorkogo', 'korona'] as StoreId[]).map((storeId) => {
            const st = state.stores[storeId];
            const currentStaffing = activeSchedule.defaultStaffing[storeId];
            return (
              <div
                key={storeId}
                className="p-4 rounded-lg border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded border border-slate-400 shrink-0"
                      style={{ backgroundColor: st.colorHex }}
                    />
                    <span className="text-sm font-bold text-slate-900">{st.shortName}</span>
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-slate-600">
                    {currentStaffing} чел./день
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1.5">
                    Сколько человек выводить в день
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() =>
                          onUpdateMonthStaffing({
                            ...activeSchedule.defaultStaffing,
                            [storeId]: cnt,
                          })
                        }
                        className={`h-8 rounded-lg text-xs font-semibold border transition-colors ${
                          currentStaffing === cnt
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {cnt} чел.
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Полное название в легенде
                  </label>
                  <input
                    type="text"
                    value={st.name}
                    onChange={(e) => onUpdateStore(storeId, { name: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Будни
                    </label>
                    <input
                      type="text"
                      value={st.weekdayHours}
                      onChange={(e) =>
                        onUpdateStore(storeId, { weekdayHours: e.target.value })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Выходные
                    </label>
                    <input
                      type="text"
                      value={st.weekendHours}
                      onChange={(e) =>
                        onUpdateStore(storeId, { weekendHours: e.target.value })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="font-display font-bold text-base text-slate-900">
          Локальное хранение и резервная копия
        </h2>
        <p className="text-xs text-slate-500">
          Все изменения автоматически сохраняются в памяти этого браузера. Вы можете скачать файл резервной копии, чтобы перенести графики на другой компьютер.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => exportBackupJson(state)}
            className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Скачать копию (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Загрузить из файла
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileImport}
            className="hidden"
          />

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetState();
                  setConfirmReset(false);
                  setBackupMessage('Данные возвращены к исходным примерам.');
                }}
                className="h-10 px-3.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Подтвердить сброс
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-10 px-3 rounded-lg border border-slate-200 text-xs text-slate-600"
              >
                Отмена
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-10 px-4 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Сбросить всё
            </button>
          )}
        </div>

        {backupMessage && (
          <p className="text-xs font-medium text-emerald-700 pt-1">{backupMessage}</p>
        )}
      </div>
    </div>
  );
};
