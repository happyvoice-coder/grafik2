import ExcelJS from 'exceljs';
import { AppState, Employee, MonthSchedule, ShiftCell, StoreConfig, StoreId } from '../types/schedule';
import { getMonthDays, getMonthTitle } from './dateUtils';
import { getEmployeeStats } from './scheduler';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getCellDisplay(
  cell: ShiftCell | undefined,
  stores: Record<StoreId, StoreConfig>
): { text: string; bg: string; fg: string } {
  if (!cell || cell.status === 'off_optional') {
    return { text: '', bg: '#FFFFFF', fg: '#0F172A' };
  }
  switch (cell.status) {
    case 'work': {
      const store = cell.store ?? 'gorkogo';
      return {
        text: String(cell.hours ?? 8),
        bg: stores[store].colorHex,
        fg: '#0F172A',
      };
    }
    case 'off_mandatory':
      return { text: '', bg: '#9CA3AF', fg: '#FFFFFF' };
    case 'sick':
      return { text: 'Б', bg: '#FACC15', fg: '#0F172A' };
    case 'fired':
      return { text: 'У', bg: '#EF4444', fg: '#FFFFFF' };
    case 'vacation':
      return { text: 'О', bg: '#84CC16', fg: '#0F172A' };
    case 'question':
      return { text: '?', bg: '#FFFFFF', fg: '#0F172A' };
  }
}

export function exportScheduleToPng(
  schedule: MonthSchedule,
  employees: Employee[],
  stores: Record<StoreId, StoreConfig>
): void {
  const days = getMonthDays(schedule.year, schedule.month);
  const title = getMonthTitle(schedule.year, schedule.month);

  const scale = 2;
  const pad = 28;
  const nameColW = 290;
  const dayColW = 34;
  const totalColW = 58;
  const normColW = 68;
  const headerH = 52;
  const rowH = 34;
  const titleBarH = 44;
  const legendGap = 22;
  const legendRowH = 26;
  const footerH = legendGap + legendRowH * 4 + 18 + legendRowH * 2 + 12;

  const tableW = nameColW + days.length * dayColW + totalColW + normColW;
  const canvasW = pad * 2 + tableW;
  const canvasH = pad * 2 + titleBarH + headerH + employees.length * rowH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`График смен — ${title}`, pad, pad + 18);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 13px "DM Sans", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Норма в мес.: ${schedule.normHours} ч.`, pad + tableW, pad + 18);

  const startY = pad + titleBarH;

  ctx.fillStyle = '#E0E7FF';
  ctx.fillRect(pad, startY, tableW, headerH);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, startY, tableW, headerH + employees.length * rowH);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ф.И.О.', pad + nameColW / 2, startY + headerH / 2);

  days.forEach((d, idx) => {
    const x = pad + nameColW + idx * dayColW;
    if (d.isWeekend) {
      ctx.fillStyle = '#DBEAFE';
      ctx.fillRect(x, startY, dayColW, headerH);
    }
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, startY + headerH + employees.length * rowH);
    ctx.stroke();

    ctx.fillStyle = d.isWeekend ? '#1D4ED8' : '#0F172A';
    ctx.font = '700 13px "JetBrains Mono", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(d.day), x + dayColW / 2, startY + 17);

    ctx.fillStyle = d.isWeekend ? '#2563EB' : '#475569';
    ctx.font = '600 11px "DM Sans", Arial, sans-serif';
    ctx.fillText(d.weekdayShort, x + dayColW / 2, startY + 37);
  });

  const totalX = pad + nameColW + days.length * dayColW;
  const normX = totalX + totalColW;

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(totalX, startY);
  ctx.lineTo(totalX, startY + headerH + employees.length * rowH);
  ctx.moveTo(normX, startY);
  ctx.lineTo(normX, startY + headerH + employees.length * rowH);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Итого', totalX + totalColW / 2, startY + headerH / 2);

  ctx.font = '700 11px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Норма', normX + normColW / 2, startY + 19);
  ctx.fillText('часов', normX + normColW / 2, startY + 35);

  employees.forEach((emp, rowIdx) => {
    const y = startY + headerH + rowIdx * rowH;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(pad + tableW, y);
    ctx.stroke();

    ctx.fillStyle = emp.isFired ? '#FEF2F2' : '#FFFFFF';
    ctx.fillRect(pad + 1, y + 1, nameColW - 2, rowH - 2);
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(emp.fullName, pad + 10, y + rowH / 2);

    days.forEach((d, dIdx) => {
      const x = pad + nameColW + dIdx * dayColW;
      const cell = schedule.cells[emp.id]?.[d.day];
      const visual = getCellDisplay(cell, stores);

      ctx.fillStyle = visual.bg;
      ctx.fillRect(x + 0.5, y + 0.5, dayColW - 1, rowH - 1);

      if (visual.text) {
        ctx.fillStyle = visual.fg;
        ctx.font = '700 14px "JetBrains Mono", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(visual.text, x + dayColW / 2, y + rowH / 2 + 0.5);
      }
    });

    const stats = getEmployeeStats(schedule, emp.id, days.length);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(totalX + 0.5, y + 0.5, totalColW - 1, rowH - 1);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14px "JetBrains Mono", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(stats.totalHours), totalX + totalColW / 2, y + rowH / 2 + 0.5);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(normX + 0.5, y + 0.5, normColW - 1, rowH - 1);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px "JetBrains Mono", Arial, sans-serif';
    ctx.fillText(`${Math.round(schedule.normHours * emp.rate)} (${emp.rate})`, normX + normColW / 2, y + rowH / 2 + 0.5);
  });

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(pad, startY, tableW, headerH + employees.length * rowH);

  const legendY = startY + headerH + employees.length * rowH + legendGap;
  const legendItems = [
    { code: 'В', label: 'выходной запланированный', bg: '#9CA3AF', fg: '#0F172A' },
    { code: 'Б', label: 'больничный', bg: '#FACC15', fg: '#0F172A' },
    { code: 'У', label: 'уволен', bg: '#EF4444', fg: '#FFFFFF' },
    { code: 'О', label: 'отпуск', bg: '#84CC16', fg: '#0F172A' },
  ];

  legendItems.forEach((item, idx) => {
    const y = legendY + idx * legendRowH;
    ctx.fillStyle = item.bg;
    ctx.fillRect(pad, y, 260, legendRowH);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, y, 260, legendRowH);

    ctx.fillStyle = item.fg;
    ctx.font = '700 12px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.code, pad + 26, y + legendRowH / 2);

    ctx.textAlign = 'left';
    ctx.fillText(item.label, pad + 56, y + legendRowH / 2);
  });

  const storesY = legendY + legendItems.length * legendRowH + 18;
  const storeList: StoreConfig[] = [stores.korona, stores.gorkogo];
  storeList.forEach((st, idx) => {
    const y = storesY + idx * (legendRowH + 4);
    ctx.fillStyle = st.colorHex;
    ctx.fillRect(pad, y, 36, legendRowH);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pad, y, 36, legendRowH);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(st.name, pad + 48, y + legendRowH / 2);

    ctx.font = '500 12px "DM Sans", Arial, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(`${st.weekdayHours}    |    ${st.weekendHours}`, pad + 320, y + legendRowH / 2);
  });

  canvas.toBlob((blob) => {
    if (!blob) return;
    const safeTitle = title.replace(/\s+/g, '_');
    downloadBlob(blob, `График_${safeTitle}.png`);
  }, 'image/png');
}

function hexToArgb(hex: string): string {
  return 'FF' + hex.replace('#', '').toUpperCase();
}

export async function exportScheduleToExcel(
  schedule: MonthSchedule,
  employees: Employee[],
  stores: Record<StoreId, StoreConfig>
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const days = getMonthDays(schedule.year, schedule.month);
  const title = getMonthTitle(schedule.year, schedule.month);
  const ws = wb.addWorksheet(title);

  ws.getColumn(1).width = 36;
  for (let i = 0; i < days.length; i++) {
    ws.getColumn(2 + i).width = 4.6;
  }
  const totalCol = 2 + days.length;
  const normCol = totalCol + 1;
  ws.getColumn(totalCol).width = 8.5;
  ws.getColumn(normCol).width = 11;

  ws.mergeCells(1, 1, 2, 1);
  const fioCell = ws.getCell(1, 1);
  fioCell.value = 'Ф.И.О.';
  fioCell.font = { name: 'Times New Roman', size: 15, bold: true };
  fioCell.alignment = { vertical: 'middle', horizontal: 'center' };
  fioCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };

  days.forEach((d, idx) => {
    const col = 2 + idx;
    const c1 = ws.getCell(1, col);
    const c2 = ws.getCell(2, col);
    c1.value = d.day;
    c2.value = d.weekdayShort;
    c1.font = { name: 'Times New Roman', size: 11, bold: true };
    c2.font = { name: 'Times New Roman', size: 10, bold: false };
    c1.alignment = { vertical: 'middle', horizontal: 'center' };
    c2.alignment = { vertical: 'middle', horizontal: 'center' };
    const fillHex = d.isWeekend ? 'FFD9E1F2' : 'FFE9EDF4';
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillHex } };
    c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillHex } };
  });

  ws.mergeCells(1, totalCol, 2, totalCol);
  const totHeader = ws.getCell(1, totalCol);
  totHeader.value = 'Итого';
  totHeader.font = { name: 'Times New Roman', size: 12, bold: true };
  totHeader.alignment = { vertical: 'middle', horizontal: 'center' };
  totHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };

  ws.mergeCells(1, normCol, 2, normCol);
  const normHeader = ws.getCell(1, normCol);
  normHeader.value = 'норма часов в мес.';
  normHeader.font = { name: 'Times New Roman', size: 10, bold: true };
  normHeader.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  normHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };

  ws.getRow(1).height = 20;
  ws.getRow(2).height = 18;

  employees.forEach((emp, rIdx) => {
    const rowNum = 3 + rIdx;
    ws.getRow(rowNum).height = 24;

    const nameCell = ws.getCell(rowNum, 1);
    nameCell.value = emp.fullName;
    nameCell.font = { name: 'Times New Roman', size: 12 };
    nameCell.alignment = { vertical: 'middle', horizontal: 'left' };

    days.forEach((d, dIdx) => {
      const col = 2 + dIdx;
      const cellData = schedule.cells[emp.id]?.[d.day];
      const visual = getCellDisplay(cellData, stores);
      const xCell = ws.getCell(rowNum, col);
      const numVal = Number(visual.text);
      xCell.value = visual.text === '' ? null : Number.isNaN(numVal) ? visual.text : numVal;
      xCell.font = {
        name: 'Times New Roman',
        size: 12,
        bold: true,
        color: { argb: hexToArgb(visual.fg) },
      };
      xCell.alignment = { vertical: 'middle', horizontal: 'center' };
      xCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexToArgb(visual.bg) } };
    });

    const stats = getEmployeeStats(schedule, emp.id, days.length);
    const totalCell = ws.getCell(rowNum, totalCol);
    const firstColLetter = ws.getColumn(2).letter;
    const lastColLetter = ws.getColumn(1 + days.length).letter;
    totalCell.value = {
      formula: `SUM(${firstColLetter}${rowNum}:${lastColLetter}${rowNum})`,
      result: stats.totalHours,
    };
    totalCell.font = { name: 'Times New Roman', size: 12, bold: true };
    totalCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const normCell = ws.getCell(rowNum, normCol);
    normCell.value = Math.round(schedule.normHours * emp.rate);
    normCell.font = { name: 'Times New Roman', size: 11 };
    normCell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const lastRow = 2 + employees.length;
  for (let r = 1; r <= lastRow; r++) {
    for (let c = 1; c <= normCol; c++) {
      ws.getCell(r, c).border = {
        top: { style: 'thin', color: { argb: 'FF1E293B' } },
        bottom: { style: 'thin', color: { argb: 'FF1E293B' } },
        left: { style: 'thin', color: { argb: 'FF1E293B' } },
        right: { style: 'thin', color: { argb: 'FF1E293B' } },
      };
    }
  }

  const legendStart = lastRow + 2;
  const legendEntries = [
    { code: 'В', text: 'выходной запланированный', bg: '9CA3AF' },
    { code: 'Б', text: 'больничный', bg: 'FACC15' },
    { code: 'У', text: 'уволен', bg: 'EF4444' },
    { code: 'О', text: 'отпуск', bg: '84CC16' },
  ];
  legendEntries.forEach((item, idx) => {
    const r = legendStart + idx;
    const c1 = ws.getCell(r, 1);
    c1.value = `${item.code} — ${item.text}`;
    c1.font = { name: 'Times New Roman', size: 11, bold: true };
    c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + item.bg } };
    c1.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' },
    };
  });

  const storeStart = legendStart + legendEntries.length + 2;
  [stores.korona, stores.gorkogo].forEach((st, idx) => {
    const r = storeStart + idx;
    const cColor = ws.getCell(r, 1);
    cColor.value = st.name;
    cColor.font = { name: 'Times New Roman', size: 11, bold: true };
    cColor.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexToArgb(st.colorHex) } };
    cColor.border = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' },
    };

    const cHours = ws.getCell(r, 2);
    cHours.value = `${st.weekdayHours}   |   ${st.weekendHours}`;
    cHours.font = { name: 'Times New Roman', size: 10 };
  });

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, `График_${title.replace(/\s+/g, '_')}.xlsx`);
}

export function exportBackupJson(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const dateStr = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `График_резервная_копия_${dateStr}.json`);
}

export function parseBackupJson(rawText: string): AppState | null {
  try {
    const parsed = JSON.parse(rawText) as AppState;
    if (!parsed || !parsed.employees || !parsed.months || !parsed.stores) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

