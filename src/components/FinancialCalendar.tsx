import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Receipt,
  Sparkles,
  Target,
} from 'lucide-react';
import type { FinanceState } from '../types/finance';
import { formatCompactID, formatNumberID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import {
  compareYearMonth,
  getDaysInMonth,
  getMonthCalendarSummary,
  getMonthName,
  MONTH_SHORT_EN,
  MONTH_SHORT_ID,
  type CalendarEventItem,
  type CalendarEventKind,
} from '../utils/calendarEvents';

type CalendarFilterMode = 'all' | 'bills' | 'transactions' | 'plans';
type CalendarZoomMode = 'month' | 'year';

interface FinancialCalendarProps {
  state: FinanceState;
  hideAmounts: boolean;
  defaultFilter?: CalendarFilterMode;
  compact?: boolean;
  onSelectBill?: (billId: string) => void;
  onSelectTransaction?: (txId: string) => void;
  onOpenFullModal?: () => void;
}

const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const FinancialCalendar: React.FC<FinancialCalendarProps> = ({
  state,
  hideAmounts,
  defaultFilter = 'all',
  compact = false,
  onSelectBill,
  onSelectTransaction,
  onOpenFullModal,
}) => {
  const { lang, tx } = useLanguage();
  const todayRef = useMemo(() => new Date(), []);

  const [zoomMode, setZoomMode] = useState<CalendarZoomMode>('month');
  const [viewYear, setViewYear] = useState<number>(() => todayRef.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => todayRef.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(() => todayRef.getDate());
  const [filterMode, setFilterMode] = useState<CalendarFilterMode>(defaultFilter);

  const mask = (v: string) => (hideAmounts ? '••••••' : v);

  const monthSummary = useMemo(
    () =>
      getMonthCalendarSummary(state, viewYear, viewMonth, {
        refDate: todayRef,
      }),
    [state, viewYear, viewMonth, todayRef]
  );

  const filterEvent = (ev: CalendarEventItem): boolean => {
    if (filterMode === 'all') return true;
    if (filterMode === 'bills') return ev.kind === 'bill' || ev.kind === 'installment';
    if (filterMode === 'transactions') {
      return ev.kind === 'income' || ev.kind === 'expense' || ev.kind === 'transfer';
    }
    if (filterMode === 'plans') {
      return ev.status === 'planned' || ev.kind === 'goal' || ev.kind === 'debt' || ev.kind === 'receivable';
    }
    return true;
  };

  const filteredEventsByDay = useMemo(() => {
    const out: Record<number, CalendarEventItem[]> = {};
    monthSummary.events.forEach((ev) => {
      if (!filterEvent(ev)) return;
      if (!out[ev.day]) out[ev.day] = [];
      out[ev.day].push(ev);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthSummary, filterMode]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let outflow = 0;
    let count = 0;
    Object.values(filteredEventsByDay).forEach((list) => {
      list.forEach((ev) => {
        count += 1;
        if (ev.kind === 'income' || ev.kind === 'receivable' || (ev.kind === 'goal' && ev.status === 'history')) {
          income += ev.amount;
        } else if (ev.isOutflow) {
          outflow += ev.amount;
        }
      });
    });
    return { income, outflow, count };
  }, [filteredEventsByDay]);

  const calendarCells = useMemo(() => {
    const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevDaysCount = getDaysInMonth(prevMonthYear, prevMonthIdx);

    const cells: { day: number; inMonth: boolean }[] = [];
    for (let i = monthSummary.startWeekday - 1; i >= 0; i--) {
      cells.push({ day: prevDaysCount - i, inMonth: false });
    }
    for (let d = 1; d <= monthSummary.daysInMonth; d++) {
      cells.push({ day: d, inMonth: true });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= trailing; d++) {
      cells.push({ day: d, inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth, monthSummary.startWeekday, monthSummary.daysInMonth]);

  const yearGridSummaries = useMemo(() => {
    if (zoomMode !== 'year') return [];
    return Array.from({ length: 12 }, (_, mIdx) =>
      getMonthCalendarSummary(state, viewYear, mIdx, { refDate: todayRef })
    );
  }, [zoomMode, state, viewYear, todayRef]);

  const handleStepMonth = (dir: -1 | 1) => {
    let nextM = viewMonth + dir;
    let nextY = viewYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
    setSelectedDay(Math.min(selectedDay, getDaysInMonth(nextY, nextM)));
  };

  const handleJumpToday = () => {
    setViewYear(todayRef.getFullYear());
    setViewMonth(todayRef.getMonth());
    setSelectedDay(todayRef.getDate());
    setZoomMode('month');
  };

  const periodRel = compareYearMonth(viewYear, viewMonth, todayRef);
  const periodDescriptor =
    periodRel === 'past'
      ? tx('Riwayat Lampau', 'Past History')
      : periodRel === 'future'
      ? tx('Rencana Mendatang', 'Upcoming Plan')
      : tx('Bulan Berjalan', 'Current Month');

  const safeSelectedDay = Math.min(selectedDay, monthSummary.daysInMonth);
  const dayEvents = filteredEventsByDay[safeSelectedDay] || [];

  const getDotColor = (kind: CalendarEventKind, status: CalendarEventItem['status']) => {
    if (kind === 'income' || kind === 'receivable') return 'bg-emerald-500';
    if (status === 'paid') return 'bg-emerald-500';
    if (kind === 'bill' || kind === 'expense') return 'bg-rose-500';
    if (kind === 'installment' || kind === 'debt') return 'bg-amber-500';
    if (kind === 'goal' || status === 'planned') return 'bg-sky-500';
    return 'bg-zinc-400';
  };

  const getEventBadgeText = (ev: CalendarEventItem) => {
    if (ev.status === 'paid') return tx('Lunas', 'Paid');
    if (ev.status === 'planned') return tx('Rencana', 'Planned');
    if (ev.status === 'due') return tx('Jatuh Tempo', 'Due');
    return tx('Riwayat', 'Logged');
  };

  const getEventIcon = (ev: CalendarEventItem) => {
    switch (ev.kind) {
      case 'income':
      case 'receivable':
        return <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'expense':
        return <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      case 'bill':
        return <Receipt className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      case 'installment':
      case 'debt':
        return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'goal':
        return <Target className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      default:
        return <Layers className="w-4 h-4 text-zinc-500" />;
    }
  };

  const yearOptions = useMemo(() => {
    const curY = todayRef.getFullYear();
    const list: number[] = [];
    for (let y = curY - 4; y <= curY + 5; y++) list.push(y);
    return list;
  }, [todayRef]);

  return (
    <div className="space-y-4">
      <div className="kasku-card p-4 sm:p-5 space-y-4">
        {/* Top Controls: Title, Month/Year Mode, Year Select & Prev/Next */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-sky-600 dark:text-sky-400 truncate">
              {zoomMode === 'year'
                ? `${tx('Kalender Tahunan', 'Annual Calendar')} · ${viewYear}`
                : `${periodDescriptor} · ${getMonthName(viewMonth, lang)} ${viewYear}`}
            </p>
            <h3 className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-white truncate flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
              {zoomMode === 'year'
                ? `${tx('Semua Bulan', 'All Months')} ${viewYear}`
                : `${getMonthName(viewMonth, lang)} ${viewYear}`}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {/* Bulanan / Tahunan toggle */}
            <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-0.5">
              <button
                type="button"
                onClick={() => setZoomMode('month')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                  zoomMode === 'month'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tx('Bulan', 'Month')}
              </button>
              <button
                type="button"
                onClick={() => setZoomMode('year')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition flex items-center gap-1 ${
                  zoomMode === 'year'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <CalendarRange className="w-3 h-3" />
                {tx('Tahun', 'Year')}
              </button>
            </div>

            <button
              type="button"
              onClick={handleJumpToday}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-700 transition whitespace-nowrap"
            >
              {tx('Kini', 'Today')}
            </button>

            {onOpenFullModal && (
              <button
                type="button"
                onClick={onOpenFullModal}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                {tx('Layar Penuh', 'Expand')}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Stepper + Year Dropdown + Category Filter */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (zoomMode === 'year' ? setViewYear((y) => y - 1) : handleStepMonth(-1))}
              aria-label={tx('Periode sebelumnya', 'Previous period')}
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-700 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              aria-label={tx('Pilih tahun', 'Select year')}
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="rounded-xl bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-extrabold text-zinc-900 dark:text-white outline-none tabular-nums"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {zoomMode === 'month' && (
              <select
                aria-label={tx('Pilih bulan', 'Select month')}
                value={viewMonth}
                onChange={(e) => {
                  const nextM = Number(e.target.value);
                  setViewMonth(nextM);
                  setSelectedDay(Math.min(selectedDay, getDaysInMonth(viewYear, nextM)));
                }}
                className="rounded-xl bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-extrabold text-zinc-900 dark:text-white outline-none"
              >
                {Array.from({ length: 12 }, (_, idx) => (
                  <option key={idx} value={idx}>
                    {getMonthName(idx, lang)}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => (zoomMode === 'year' ? setViewYear((y) => y + 1) : handleStepMonth(1))}
              aria-label={tx('Periode berikutnya', 'Next period')}
              className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-700 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {zoomMode === 'month' && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'all', label: tx('Semua', 'All') },
                  { id: 'bills', label: tx('Tagihan & Cicilan', 'Bills') },
                  { id: 'transactions', label: tx('Transaksi', 'Txns') },
                  { id: 'plans', label: tx('Rencana', 'Plans') },
                ] as { id: CalendarFilterMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                    filterMode === tab.id
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {zoomMode === 'year' ? (
          /* 12-Month Year Grid View (Past History, Current Year, Future Years) */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {yearGridSummaries.map((ms) => {
              const rel = compareYearMonth(viewYear, ms.monthIndex, todayRef);
              const isCurrent = rel === 'current';
              const shortNames = lang === 'en' ? MONTH_SHORT_EN : MONTH_SHORT_ID;
              return (
                <button
                  key={ms.monthIndex}
                  type="button"
                  onClick={() => {
                    setViewMonth(ms.monthIndex);
                    setSelectedDay(1);
                    setZoomMode('month');
                  }}
                  className={`text-left rounded-2xl p-3 border transition-all hover:scale-[1.01] ${
                    isCurrent
                      ? 'bg-zinc-950 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 shadow-sm'
                      : 'bg-zinc-50 dark:bg-zinc-900/70 border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold">{shortNames[ms.monthIndex]} {viewYear}</span>
                    <span
                      className={`text-[10px] font-bold ${
                        isCurrent
                          ? 'text-emerald-300 dark:text-emerald-700'
                          : rel === 'past'
                          ? 'text-zinc-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {rel === 'past'
                        ? tx('Riwayat', 'Past')
                        : rel === 'future'
                        ? tx('Rencana', 'Plan')
                        : tx('Kini', 'Now')}
                    </span>
                  </div>

                  <div className="mt-2 space-y-0.5 text-[11px] tabular-nums">
                    <p
                      className={`font-bold truncate ${
                        isCurrent ? 'text-emerald-300 dark:text-emerald-700' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      +{mask(formatCompactID(ms.totalIncome))}
                    </p>
                    <p
                      className={`font-bold truncate ${
                        isCurrent ? 'text-rose-300 dark:text-rose-600' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      -{mask(formatCompactID(ms.totalOutflow))}
                    </p>
                  </div>

                  <p
                    className={`text-[10px] mt-2 truncate ${
                      isCurrent ? 'text-white/70 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {ms.billsCount} {tx('tagihan/cicilan', 'bills')} · {ms.events.length} {tx('agenda', 'events')}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          /* Month Day Grid */
          <>
            {/* Monthly Snapshot Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 p-2.5 text-center">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-zinc-500 truncate">
                  {tx('Masuk / Target', 'Inflow')}
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
                  +{mask(formatCompactID(filteredTotals.income))}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-zinc-500 truncate">
                  {tx('Keluar / Tagihan', 'Outflow')}
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums truncate">
                  -{mask(formatCompactID(filteredTotals.outflow))}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-zinc-500 truncate">
                  {tx('Agenda Bulan Ini', 'Events')}
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-white tabular-nums truncate">
                  {filteredTotals.count} {tx('item', 'items')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-zinc-400">
              {(lang === 'en' ? WEEKDAYS_EN : WEEKDAYS_ID).map((wd) => (
                <span key={wd}>{wd}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell, idx) => {
                const dayList = cell.inMonth ? filteredEventsByDay[cell.day] || [] : [];
                const isSelected = cell.inMonth && safeSelectedDay === cell.day;
                const isToday =
                  cell.inMonth &&
                  viewYear === todayRef.getFullYear() &&
                  viewMonth === todayRef.getMonth() &&
                  cell.day === todayRef.getDate();

                return (
                  <button
                    key={`${idx}-${cell.day}`}
                    type="button"
                    disabled={!cell.inMonth}
                    onClick={() => cell.inMonth && setSelectedDay(cell.day)}
                    className={`relative ${
                      compact ? 'h-12' : 'h-14'
                    } rounded-2xl flex flex-col items-center justify-start pt-1.5 transition-all ${
                      !cell.inMonth
                        ? 'text-zinc-300 dark:text-zinc-700 cursor-default'
                        : isSelected
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-sm'
                        : isToday
                        ? 'bg-sky-50 dark:bg-sky-950/40 border border-sky-400/70 text-sky-900 dark:text-sky-100'
                        : 'bg-zinc-100/80 dark:bg-zinc-800/70 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="text-xs font-bold tabular-nums">{cell.day}</span>
                    {dayList.length > 0 && (
                      <div className="mt-1 flex items-center gap-0.5 flex-wrap justify-center px-0.5">
                        {dayList.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className={`w-1.5 h-1.5 rounded-full ${getDotColor(ev.kind, ev.status)}`}
                          />
                        ))}
                        {dayList.length > 3 && (
                          <span className="text-[9px] font-extrabold leading-none">
                            +{dayList.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Color Legend */}
            <div className="flex items-center justify-center gap-4 flex-wrap text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 pt-1">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {tx('Masuk / Lunas', 'In / Paid')}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {tx('Keluar / Tagihan', 'Out / Bill')}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                {tx('Cicilan / Utang', 'Installment / Debt')}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                {tx('Rencana / Target', 'Plan / Goal')}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Selected Day Agenda Detail (in Month mode) */}
      {zoomMode === 'month' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-extrabold text-zinc-900 dark:text-white">
              {safeSelectedDay} {getMonthName(viewMonth, lang)} {viewYear}
            </span>
            <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tabular-nums">
              {dayEvents.length} {tx('agenda', 'events')} ·{' '}
              {mask(
                formatCompactID(
                  dayEvents.reduce((s, e) => s + (e.isOutflow ? -e.amount : e.amount), 0)
                )
              )}
            </span>
          </div>

          {dayEvents.length === 0 ? (
            <div className="kasku-card p-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {tx(
                `Tidak ada riwayat atau rencana terjadwal pada ${safeSelectedDay} ${getMonthName(viewMonth, lang)} ${viewYear}.`,
                `No history or planned schedules on ${getMonthName(viewMonth, lang)} ${safeSelectedDay}, ${viewYear}.`
              )}
            </div>
          ) : (
            <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
              {dayEvents.map((ev) => {
                const clickable =
                  (ev.kind === 'bill' && ev.refId && onSelectBill) ||
                  ((ev.kind === 'income' || ev.kind === 'expense' || ev.kind === 'transfer') &&
                    ev.refId &&
                    onSelectTransaction);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    disabled={!clickable}
                    onClick={() => {
                      if (ev.kind === 'bill' && ev.refId && onSelectBill) onSelectBill(ev.refId);
                      else if (
                        (ev.kind === 'income' || ev.kind === 'expense' || ev.kind === 'transfer') &&
                        ev.refId &&
                        onSelectTransaction
                      ) {
                        onSelectTransaction(ev.refId);
                      }
                    }}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left ${
                      clickable
                        ? 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60 cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                        {getEventIcon(ev)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white truncate">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {getEventBadgeText(ev)} · {ev.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                          ev.isOutflow
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {ev.isOutflow ? '-' : '+'}
                        {mask(`Rp ${formatNumberID(ev.amount)}`)}
                      </p>
                      {ev.status === 'paid' && (
                        <span className="text-[10px] font-bold text-emerald-600 inline-flex items-center gap-0.5 justify-end">
                          <CheckCircle2 className="w-3 h-3" />
                          {tx('Selesai', 'Done')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
