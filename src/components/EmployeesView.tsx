import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Employee, StoreConfig, StoreId } from '../types/schedule';

interface EmployeesViewProps {
  employees: Employee[];
  stores: Record<StoreId, StoreConfig>;
  onAddEmployee: (fullName: string, defaultStore: StoreId, rate: number) => void;
  onUpdateEmployee: (id: string, patch: Partial<Employee>) => void;
  onMoveEmployee: (id: string, dir: -1 | 1) => void;
  onDeleteEmployee: (id: string) => void;
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  employees,
  stores,
  onAddEmployee,
  onUpdateEmployee,
  onMoveEmployee,
  onDeleteEmployee,
}) => {
  const [newName, setNewName] = useState('');
  const [newStore, setNewStore] = useState<StoreId>('gorkogo');
  const [newRate, setNewRate] = useState('0.5');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const rate = Number(newRate);
    onAddEmployee(trimmed, newStore, Number.isNaN(rate) || rate <= 0 ? 0.5 : rate);
    setNewName('');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display font-bold text-base text-slate-900 mb-1">
          Добавить сотрудника
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Укажите основную торговую точку — автогенератор будет в первую очередь ставить сотрудника на неё.
        </p>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ф.И.О. сотрудника"
            className="sm:col-span-6 h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <select
            value={newStore}
            onChange={(e) => setNewStore(e.target.value as StoreId)}
            className="sm:col-span-3 h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="gorkogo">{stores.gorkogo.shortName}</option>
            <option value="korona">{stores.korona.shortName}</option>
          </select>
          <select
            value={newRate}
            onChange={(e) => setNewRate(e.target.value)}
            className="sm:col-span-1 h-10 px-2 rounded-lg border border-slate-300 text-sm font-mono-tabular text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="0.5">0.5</option>
            <option value="1">1.0</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Добавить
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-slate-900">
            Список сотрудников ({employees.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-200">
          {employees.map((emp, idx) => (
            <div
              key={emp.id}
              className={`px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                emp.isFired ? 'bg-red-50/50' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveEmployee(emp.id, -1)}
                    className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25"
                    aria-label="Переместить вверх"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === employees.length - 1}
                    onClick={() => onMoveEmployee(emp.id, 1)}
                    className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25"
                    aria-label="Переместить вниз"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={emp.fullName}
                  onChange={(e) => onUpdateEmployee(emp.id, { fullName: e.target.value })}
                  className="w-full max-w-sm h-9 px-2.5 rounded-lg border border-transparent hover:border-slate-300 focus:border-slate-900 focus:outline-none text-sm font-medium text-slate-900 bg-transparent focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  {(['gorkogo', 'korona'] as StoreId[]).map((stId) => (
                    <button
                      key={stId}
                      type="button"
                      onClick={() => onUpdateEmployee(emp.id, { defaultStore: stId })}
                      style={{
                        backgroundColor:
                          emp.defaultStore === stId ? stores[stId].colorHex : 'transparent',
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        emp.defaultStore === stId
                          ? 'text-slate-950 font-semibold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {stores[stId].shortName}
                    </button>
                  ))}
                </div>

                <select
                  value={String(emp.rate)}
                  onChange={(e) =>
                    onUpdateEmployee(emp.id, { rate: Number(e.target.value) || 0.5 })
                  }
                  className="h-8 px-2 rounded-lg border border-slate-200 text-xs font-mono-tabular bg-white text-slate-800"
                  title="Ставка"
                >
                  <option value="0.5">0.5 ст.</option>
                  <option value="1">1.0 ст.</option>
                </select>

                <button
                  type="button"
                  onClick={() => onUpdateEmployee(emp.id, { isFired: !emp.isFired })}
                  className={`h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    emp.isFired
                      ? 'bg-red-100 border-red-300 text-red-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {emp.isFired ? 'В архиве (У)' : 'Работает'}
                </button>

                {confirmDeleteId === emp.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEmployee(emp.id);
                        setConfirmDeleteId(null);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                    >
                      Удалить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-600"
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(emp.id)}
                    className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 transition-colors"
                    aria-label="Удалить сотрудника"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
