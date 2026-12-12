import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CalendarDays,
  ChevronDown,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  FinanceState,
  InsightStoryId,
  ModulePage,
  OverviewTileConfig,
  OverviewTileKey,
  TransactionItem,
  WorkspaceAccount,
} from '../types/finance';
import { formatCompactID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import {
  getMonthKey,
  type RecapNotificationItem,
  type RecapPeriodKind,
} from '../utils/periodRecap';
import { FinancialCalendar } from './FinancialCalendar';
import { RecapNotificationBanner } from './PeriodRecapModal';
import { WorkspaceFeaturePanel } from './WorkspaceFeaturePanel';

interface OverviewViewProps {
  state: FinanceState;
  workspace?: WorkspaceAccount;
  monthLabel: string;
  hideAmounts: boolean;
  recapNotifications?: RecapNotificationItem[];
  onOpenRecap?: (kind: RecapPeriodKind, periodKey: string, notificationId?: string) => void;
  onDismissRecapNotification?: (id: string) => void;
  onSelectTransaction?: (tx: TransactionItem) => void;
  onOpenStory: (story: InsightStoryId) => void;
  onNavigate: (page: ModulePage) => void;
  onUpdateTiles: (tiles: OverviewTileConfig[]) => void;
  onLogFamilyContribution?: (memberId: string, amount: number, note: string) => void;
  onQuickCreateClientInvoice?: (
    clientName: string,
    title: string,
    amount: number,
    dueDateISO: string
  ) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  workspace,
  monthLabel,
  hideAmounts,
  recapNotifications = [],
  onOpenRecap,
  onDismissRecapNotification,
  onSelectTransaction,
  onOpenStory,
  onNavigate,
  onUpdateTiles,
  onLogFamilyContribution,
  onQuickCreateClientInvoice,
}) => {
  const { tx } = useLanguage();
  const [sectionFilter, setSectionFilter] = useState<'all' | 'thisMonth' | 'comingUp' | 'yourMoney'>('all');
  const [editingTiles, setEditingTiles] = useState(false);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [showInlineCalendar, setShowInlineCalendar] = useState(false);

  const mask = (text: string) => (hideAmounts ? '••••••' : text);

  const summary = useMemo(() => {
    const expenses = state.transactions.filter((t) => t.type === 'expense' && !t.excludeFromSpending);
    const incomes = state.transactions.filter((t) => t.type === 'income');
    const spent = expenses.reduce((s, t) => s + t.amount, 0);
    const totalIn = incomes.reduce((s, t) => s + t.amount, 0);
    const budget = state.totalBudget ?? 0;
    const leftToSpend = Math.max(0, budget - spent);
    const spentPct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
    const safePerDay = Math.round(leftToSpend / 22);

    // Top categories
    const catTotals: Record<string, number> = {};
    for (const tx of expenses) {
      catTotals[tx.category] = (catTotals[tx.category] || 0) + tx.amount;
    }
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const topCat = sortedCats[0] || ['Makanan', 0];
    const topCatPct = spent > 0 ? Math.round((topCat[1] / spent) * 100) : 0;

    // Bills
    const unpaidBills = state.bills.filter((b) => !b.isPaid);
    const upcomingTotal = unpaidBills.reduce((s, b) => s + b.amount, 0);
    const subscriptions = state.bills.filter((b) => b.category === 'Langganan');
    const subsTotal = subscriptions.reduce((s, b) => s + b.amount, 0);

    // PayLater Cards & Installments
    const paylaterCards = state.cards.filter((c) => c.type === 'paylater');
    const creditLimitTotal = paylaterCards.reduce((s, c) => s + c.limitAmount, 0);
    const creditUsedTotal = paylaterCards.reduce((s, c) => s + c.usedThisMonth, 0);
    const creditUsedPct = creditLimitTotal > 0 ? Math.round((creditUsedTotal / creditLimitTotal) * 100) : 0;
    const installmentMonthly = (state.installments || [])
      .filter((i) => i.paidMonths < i.tenorMonths)
      .reduce((s, i) => s + i.monthlyAmount, 0);

    // Cash & Debit
    const cashDebitCards = state.cards.filter((c) => c.type === 'debit' || c.type === 'other');
    const cashDebitTotal = cashDebitCards.reduce((s, c) => s + c.balance, 0);

    // Portfolio & Assets & Net Worth
    const portfolioItems = state.assets.filter((a) => a.group === 'portfolio');
    const portfolioTotal = portfolioItems.reduce((s, a) => s + a.valueIdr, 0);
    const otherAssetsTotal = state.assets
      .filter((a) => a.group !== 'portfolio')
      .reduce((s, a) => s + a.valueIdr, 0);
    const totalDebts = state.debts.reduce((s, d) => s + d.remainingAmount, 0);
    const netWorth = Math.max(0, otherAssetsTotal + portfolioTotal - totalDebts);

    // Goals
    const goalsSaved = state.goals.reduce((s, g) => s + g.savedAmount, 0);

    // Unbilled / To Review
    const unbilledCount = state.transactions.filter((t) => t.status === 'unbilled').length;

    const savingsRate = totalIn > 0 ? Math.round(((totalIn - spent) / totalIn) * 100) : 0;

    return {
      spent,
      totalIn,
      budget,
      leftToSpend,
      spentPct,
      safePerDay,
      sortedCats,
      topCat,
      topCatPct,
      unpaidBills,
      upcomingTotal,
      subscriptions,
      subsTotal,
      creditUsedPct,
      installmentMonthly,
      cashDebitCards,
      cashDebitTotal,
      portfolioItems,
      portfolioTotal,
      totalDebts,
      netWorth,
      goalsSaved,
      unbilledCount,
      savingsRate,
    };
  }, [state]);

  const toggleTile = (key: OverviewTileKey) => {
    onUpdateTiles(
      state.overviewTiles.map((t) => (t.key === key ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const moveTile = (key: OverviewTileKey, dir: -1 | 1) => {
    const list = [...state.overviewTiles];
    const idx = list.findIndex((t) => t.key === key);
    if (idx < 0) return;
    const target = list[idx];
    // Find nearest neighbor in the same section
    let swapIdx = idx + dir;
    while (swapIdx >= 0 && swapIdx < list.length && list[swapIdx].section !== target.section) {
      swapIdx += dir;
    }
    if (swapIdx < 0 || swapIdx >= list.length) return;
    [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
    onUpdateTiles(list);
  };

  const visibleTiles = state.overviewTiles.filter((t) => {
    if (!t.enabled) return false;
    if (sectionFilter === 'all') return true;
    return t.section === sectionFilter;
  });

  const renderTile = (tile: OverviewTileConfig) => {
    switch (tile.key) {
      case 'trend':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('trend')}
            className="col-span-2 text-left rounded-[26px] p-5 bg-gradient-to-br from-rose-50 to-pink-50/70 dark:from-rose-950/40 dark:to-zinc-900 border border-rose-100/80 dark:border-rose-900/40 transition-transform active:scale-[0.99] overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tren</p>
                <p className="text-3xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                  {mask(formatCompactID(summary.spent))}
                </p>
              </div>
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                ↓ 4,2% vs Nov
              </span>
            </div>
            <svg viewBox="0 0 300 68" className="w-full h-16 mt-3 overflow-visible">
              <defs>
                <linearGradient id="ovTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#be185d" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#be185d" stopOpacity="0.04" />
                </linearGradient>
              </defs>
              <path
                d="M0 64 Q 40 60 80 54 T 160 44 T 230 28 T 300 6"
                fill="none"
                stroke="#be185d"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <path
                d="M0 64 Q 30 58 55 52 L 85 50 L 85 68 L 0 68 Z"
                fill="url(#ovTrendFill)"
              />
              <path
                d="M0 64 Q 30 58 55 52 L 85 50"
                fill="none"
                stroke="#be185d"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <text x="72" y="42" className="fill-zinc-700 dark:fill-zinc-300 text-[10px] font-semibold">
                Des
              </text>
              <text x="275" y="24" className="fill-zinc-500 text-[10px] font-semibold">
                Nov
              </text>
            </svg>
          </button>
        );

      case 'topCategory': {
        const second = summary.sortedCats[1];
        const secondPct = summary.spent > 0 && second ? Math.round((second[1] / summary.spent) * 100) : 0;
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('spending')}
            className="text-left rounded-[26px] p-4 bg-[#f5efe8] dark:bg-amber-950/25 border border-amber-100/70 dark:border-amber-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Kategori Teratas</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.topCat[1]))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
                {summary.topCat[0]} · {summary.topCatPct}%
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1 mt-3 h-24">
              <div className="col-span-2 flex flex-col gap-1">
                <div className="flex-[2] rounded-lg bg-[#9a4d0c] p-2 text-white flex flex-col justify-start">
                  <span className="text-[11px] font-bold leading-tight truncate">{summary.topCat[0]}</span>
                  <span className="text-[10px] opacity-90 tabular-nums">{summary.topCatPct}%</span>
                </div>
                <div className="flex-1 rounded-lg bg-[#dfc9b4] dark:bg-amber-900/50 p-1.5 text-zinc-900 dark:text-amber-100 flex items-center justify-between">
                  <span className="text-[10px] font-semibold truncate">{second?.[0] || 'Lainnya'}</span>
                  <span className="text-[10px] tabular-nums">{secondPct}%</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex-1 rounded-lg bg-[#e6d5c4] dark:bg-amber-900/35 p-1 text-[10px] font-semibold text-zinc-800 dark:text-amber-100 flex items-end">
                  11%
                </div>
                <div className="flex-1 rounded-lg bg-[#ecdfd2] dark:bg-amber-900/25 p-1 text-[10px] font-semibold text-zinc-800 dark:text-amber-100 flex items-end">
                  6%
                </div>
              </div>
            </div>
          </button>
        );
      }

      case 'budget':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('budget')}
            className="text-left rounded-[26px] p-4 bg-[#f3f0e5] dark:bg-stone-900 border border-stone-200/70 dark:border-stone-800 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Anggaran</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.safePerDay))}
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400"> /hari</span>
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Sesuai jalur</p>
            </div>
            <div className="mt-4">
              <div className="relative h-14 rounded-xl bg-[#e7e1cf] dark:bg-stone-800 overflow-hidden">
                <div
                  className="h-full bg-[#cfc5a7] dark:bg-stone-700"
                  style={{ width: `${Math.max(12, summary.spentPct)}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-zinc-900 dark:bg-white"
                  style={{ left: '34%' }}
                />
                <span className="absolute top-2 left-2.5 text-xs font-bold text-zinc-800 dark:text-zinc-100 tabular-nums">
                  {summary.spentPct}%
                </span>
                <span className="absolute bottom-2 right-2.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                  Hari ini
                </span>
              </div>
            </div>
          </button>
        );

      case 'moneyFlow':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('moneyFlow')}
            className="text-left rounded-[26px] p-4 bg-[#eaf2fb] dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Arus Uang</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.totalIn))}
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400"> masuk</span>
              </p>
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-2.5 rounded-full bg-blue-600 w-full" />
              <div className="h-2.5 rounded-full bg-blue-300 dark:bg-blue-800 w-2/5" />
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 tabular-nums pt-1">
                {mask(formatCompactID(summary.spent))} keluar
              </p>
            </div>
          </button>
        );

      case 'savingsRate':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('savingsRate')}
            className="text-left rounded-[26px] p-4 bg-[#e8f5ef] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Rasio Tabungan</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {summary.savingsRate}%
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Bulan ini</p>
            </div>
            <div className="flex items-end gap-1.5 h-10 mt-3">
              {[38, 52, 46, 61, 44, Math.max(15, Math.abs(summary.savingsRate))].map((h, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-t-md ${
                    i === 5 ? 'bg-emerald-600' : 'bg-emerald-200 dark:bg-emerald-900/60'
                  }`}
                  style={{ height: `${Math.min(100, h)}%` }}
                />
              ))}
            </div>
          </button>
        );

      case 'forecast':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('forecast')}
            className="text-left rounded-[26px] p-4 bg-[#f0ecfb] dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Proyeksi</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(Math.max(0, summary.cashDebitTotal - 11_375_000)))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Akhir Des</p>
            </div>
            <svg viewBox="0 0 140 44" className="w-full h-11 mt-2">
              <path
                d="M0 10 L35 10 L35 18 L70 18 L70 28 L105 28 L105 36 L140 36"
                fill="none"
                stroke="#7c3aed"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        );

      case 'upcoming': {
        const dueDays = new Set(summary.unpaidBills.map((b) => b.dueDay));
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('bills')}
            className="col-span-2 text-left rounded-[26px] p-5 bg-[#e7f4e9] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 transition-transform active:scale-[0.99]"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Tagihan Mendatang</p>
                <p className="text-3xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                  {mask(formatCompactID(summary.upcomingTotal))}
                </p>
              </div>
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums">
                {summary.unpaidBills.length} tagihan tersisa
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                const isDue = dueDays.has(day);
                const isToday = day === 9;
                return (
                  <div
                    key={day}
                    className={`h-7 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums ${
                      isDue
                        ? 'bg-[#1c5e28] text-white'
                        : isToday
                        ? 'border-2 border-zinc-900 dark:border-white bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white'
                        : 'bg-[#d5ebd8]/75 dark:bg-emerald-900/30 text-zinc-700 dark:text-emerald-200'
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </button>
        );
      }

      case 'cardBills':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('paylater')}
            className="text-left rounded-[26px] p-4 bg-[#f5eaea] dark:bg-rose-950/25 border border-rose-100/80 dark:border-rose-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">PayLater & Cicilan</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.installmentMonthly))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {state.installments?.filter((i) => i.paidMonths < i.tenorMonths).length || 0} cicilan aktif
              </p>
            </div>
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mt-4 tabular-nums">
              {summary.creditUsedPct}% limit PayLater terpakai
            </p>
          </button>
        );

      case 'subscriptions':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('bills')}
            className="text-left rounded-[26px] p-4 bg-[#ebf2f8] dark:bg-sky-950/25 border border-sky-100 dark:border-sky-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Langganan</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.subsTotal))}
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400"> /bln</span>
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {summary.subscriptions.length} aktif
              </p>
            </div>
            <div className="flex gap-1 mt-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 flex-1 rounded-sm ${
                    i < summary.subscriptions.length ? 'bg-sky-600' : 'bg-sky-200 dark:bg-sky-900'
                  }`}
                />
              ))}
            </div>
          </button>
        );

      case 'toReview':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onNavigate('spending')}
            className="text-left rounded-[26px] p-4 bg-[#f3eef8] dark:bg-purple-950/25 border border-purple-100 dark:border-purple-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Perlu Ditinjau</p>
            <p className="text-lg font-bold text-zinc-900 dark:text-white mt-2 tabular-nums">
              {summary.unbilledCount > 0 ? `${summary.unbilledCount} belum ditagih` : 'Semua aman'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Ketuk untuk periksa</p>
          </button>
        );

      case 'netWorth': {
        const timeline = state.netWorthTimeline || [];
        const points = timeline.length > 1 ? timeline : [
          { monthLabel: 'Okt', assets: summary.netWorth * 0.92, debts: summary.totalDebts, netWorth: summary.netWorth * 0.92 },
          { monthLabel: 'Nov', assets: summary.netWorth * 0.96, debts: summary.totalDebts, netWorth: summary.netWorth * 0.96 },
          { monthLabel: 'Des', assets: summary.netWorth + summary.totalDebts, debts: summary.totalDebts, netWorth: summary.netWorth },
        ];
        const minNw = Math.min(...points.map((p) => p.netWorth));
        const maxNw = Math.max(...points.map((p) => p.netWorth), minNw + 1);
        const pathPts = points.map((p, idx) => {
          const x = (idx / Math.max(1, points.length - 1)) * 300;
          const y = 62 - ((p.netWorth - minNw) / Math.max(1, maxNw - minNw)) * 50;
          return { x, y, ...p };
        });
        const lineD = pathPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
        const areaD = `${lineD} L 300 68 L 0 68 Z`;
        const firstVal = points[0]?.netWorth || 0;
        const lastVal = points[points.length - 1]?.netWorth || summary.netWorth;
        const delta = lastVal - firstVal;

        return (
          <div
            key={tile.key}
            className="col-span-2 rounded-[26px] p-5 bg-[#e6eefc] dark:bg-blue-950/35 border border-blue-100 dark:border-blue-900/40 overflow-hidden space-y-2.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 truncate">
                  {tx('Net Worth Timeline · Kekayaan Bersih', 'Net Worth Timeline')}
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {mask(formatCompactID(summary.netWorth))}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums block">
                  {delta >= 0 ? `↑ ${mask(formatCompactID(delta))}` : `↓ ${mask(formatCompactID(Math.abs(delta)))}`}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStory('netWorth')}
                  className="text-[11px] font-bold text-blue-700 dark:text-blue-300 underline mt-0.5"
                >
                  Buka Analitik →
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenStory('netWorth')}
              className="w-full text-left block"
            >
              <svg viewBox="0 0 300 72" className="w-full h-20 overflow-visible">
                <defs>
                  <linearGradient id="ovNwFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={areaD} fill="url(#ovNwFill)" />
                <path d={lineD} fill="none" stroke="#1d4ed8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {pathPts.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r={i === pathPts.length - 1 ? 4 : 2.3}
                    fill={i === pathPts.length - 1 ? '#1d4ed8' : '#60a5fa'}
                  />
                ))}
              </svg>
            </button>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-blue-200/70 dark:border-blue-800/40 text-[11px]">
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Total Aset</p>
                <p className="font-extrabold tabular-nums text-zinc-900 dark:text-white">
                  {mask(formatCompactID(summary.netWorth + summary.totalDebts))}
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Total Utang</p>
                <p className="font-extrabold tabular-nums text-rose-600">
                  {mask(formatCompactID(summary.totalDebts))}
                </p>
              </div>
              <div className="text-right">
                <p className="text-zinc-500 dark:text-zinc-400">Periode</p>
                <p className="font-bold text-zinc-800 dark:text-zinc-200">
                  {points[0]?.monthLabel} – {points[points.length - 1]?.monthLabel} 2026
                </p>
              </div>
            </div>
          </div>
        );
      }

      case 'cashDebit':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('cashDebit')}
            className="text-left rounded-[26px] p-4 bg-[#e4f3ef] dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/40 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Tunai & Debit</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.cashDebitTotal))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {summary.cashDebitCards.length} akun
              </p>
            </div>
            <div className="space-y-1.5 mt-3">
              {summary.cashDebitCards.slice(0, 2).map((c, idx) => (
                <div
                  key={c.id}
                  className={`rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold ${
                    idx === 0
                      ? 'bg-[#047857] text-white'
                      : 'bg-[#bde5d8] dark:bg-teal-900/60 text-zinc-900 dark:text-teal-100'
                  }`}
                >
                  <span className="truncate max-w-[80px]">{c.name}</span>
                  <span className="tabular-nums">{mask(formatCompactID(c.balance))}</span>
                </div>
              ))}
            </div>
          </button>
        );

      case 'portfolio':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('portfolio')}
            className="text-left rounded-[26px] p-4 bg-[#f1eaf8] dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Portofolio</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.portfolioTotal))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {summary.portfolioItems.reduce((s, a) => s + (a.holdingsCount ?? 1), 0)} kepemilikan
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-3">
              <div className="rounded-lg bg-[#7e22ce] text-white p-2 text-[10px] font-semibold leading-tight">
                <p className="truncate">Emas Antam</p>
                <p className="opacity-85 tabular-nums">22%</p>
              </div>
              <div className="rounded-lg bg-[#d8c4eb] dark:bg-purple-900/50 text-zinc-900 dark:text-purple-100 p-2 text-[10px] font-semibold leading-tight">
                <p className="truncate">Lainnya</p>
                <p className="opacity-85 tabular-nums">78%</p>
              </div>
            </div>
          </button>
        );

      case 'debtPayoff':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('debtPayoff')}
            className="text-left rounded-[26px] p-4 bg-[#faf0eb] dark:bg-orange-950/25 border border-orange-100 dark:border-orange-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Pelunasan Utang</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white mt-0.5">Mar 2028</p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 tabular-nums">
                {mask(formatCompactID(summary.totalDebts))} tersisa
              </p>
            </div>
            <p className="text-xs font-semibold text-orange-700 dark:text-orange-400 mt-3">
              7 bln lebih cepat
            </p>
          </button>
        );

      case 'goals':
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpenStory('goals')}
            className="text-left rounded-[26px] p-4 bg-[#e7f6ea] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/30 transition-transform active:scale-[0.98] flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Kantung & Goals</p>
              <p className="text-2xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                {mask(formatCompactID(summary.goalsSaved))}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {state.goals.length} target aktif
              </p>
            </div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-3">
              Semua sesuai jalur
            </p>
          </button>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Automated Monthly / Annual Achievement Notification Banner */}
      {recapNotifications.length > 0 && onOpenRecap && onDismissRecapNotification && (
        <RecapNotificationBanner
          notifications={recapNotifications}
          state={state}
          workspaceName={workspace?.name || 'FinLog'}
          hideAmounts={hideAmounts}
          onOpenRecap={onOpenRecap}
          onDismissNotification={onDismissRecapNotification}
        />
      )}

      {/* Left to spend Hero Banner */}
      <button
        type="button"
        onClick={() => onNavigate('budget')}
        className="w-full text-left rounded-[28px] overflow-hidden bg-zinc-950 text-white shadow-sm border border-zinc-800 relative transition-transform active:scale-[0.99]"
      >
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500/20 via-sky-500/10 to-transparent transition-all duration-300 pointer-events-none"
          style={{ width: `${Math.max(10, Math.min(100, 100 - summary.spentPct))}%` }}
        />
        <div className="relative z-10 p-5 sm:p-6 min-w-0">
          <p className="text-xs font-semibold text-zinc-300 truncate">
            {tx('Sisa untuk belanja · 22 hari lagi', 'Left to spend · 22 days left')}
          </p>
          <p className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums mt-1 truncate">
            {mask(formatCompactID(summary.leftToSpend))}
          </p>
          <p className="text-xs font-medium text-zinc-300 mt-3 tabular-nums break-words">
            {mask(formatCompactID(summary.spent))} {tx('terpakai', 'spent')} · {tx('Anggaran', 'Budget')} {mask(formatCompactID(summary.budget))}
          </p>
        </div>
      </button>

      {/* Category-Specific Workspace Feature Panel */}
      {workspace && onLogFamilyContribution && onQuickCreateClientInvoice && (
        <WorkspaceFeaturePanel
          workspace={workspace}
          hideAmounts={hideAmounts}
          onNavigate={onNavigate}
          onLogFamilyContribution={onLogFamilyContribution}
          onQuickCreateClientInvoice={onQuickCreateClientInvoice}
        />
      )}

      {/* Filter Pill, Calendar, Recap & Edit Overview Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="relative inline-flex items-center min-w-0">
          <select
            aria-label={tx('Filter bagian ringkasan', 'Filter overview section')}
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value as typeof sectionFilter)}
            className="appearance-none bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-full pl-4 pr-9 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 shadow-xs cursor-pointer max-w-full"
          >
            <option value="all">{tx('Semua bagian', 'All sections')}</option>
            <option value="thisMonth">{tx('Bulan ini', 'This month')}</option>
            <option value="comingUp">{tx('Mendatang', 'Coming up')}</option>
            <option value="yourMoney">{tx('Keuangan Anda', 'Your money')}</option>
          </select>
          <ChevronDown className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-3" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowInlineCalendar((v) => !v)}
            className={`h-11 px-3.5 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap ${
              showInlineCalendar
                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            {tx('Kalender', 'Calendar')}
          </button>

          {onOpenRecap && (
            <button
              type="button"
              onClick={() => onOpenRecap('monthly', getMonthKey(new Date()))}
              className="h-11 px-3.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200 shadow-xs hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-sky-600 shrink-0" />
              {tx('Infografis', 'Recap')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setEditingTiles(true)}
            aria-label={tx('Atur Ringkasan', 'Customize Overview')}
            className="w-11 h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200 shadow-xs hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Financial Calendar in Overview (Past, Present & Future Plans) */}
      {showInlineCalendar && (
        <FinancialCalendar
          state={state}
          hideAmounts={hideAmounts}
          compact
          onOpenFullModal={() => setCalendarModalOpen(true)}
          onSelectBill={() => onNavigate('bills')}
          onSelectTransaction={(txId) => {
            const matched = state.transactions.find((t) => t.id === txId);
            if (matched && onSelectTransaction) {
              onSelectTransaction(matched);
            } else {
              onNavigate('spending');
            }
          }}
        />
      )}

      {/* Responsive Bento Grid: 2 cols on mobile, 4 cols on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {visibleTiles.map((tile) => renderTile(tile))}
      </div>

      {/* Full Calendar Modal for exploring all months/years, history & future plans */}
      {calendarModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setCalendarModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f5f7] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-white truncate">
                  {tx('Semua Kalender, Riwayat & Rencana', 'Full Financial Calendar, History & Plans')}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {tx(
                    'Jelajahi riwayat bulan/tahun lalu atau jadwalkan rencana masa depan.',
                    'Browse past months/years or preview upcoming schedules.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCalendarModalOpen(false)}
                aria-label={tx('Tutup kalender', 'Close calendar')}
                className="w-9 h-9 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <FinancialCalendar
              state={state}
              hideAmounts={hideAmounts}
              onSelectBill={() => {
                setCalendarModalOpen(false);
                onNavigate('bills');
              }}
              onSelectTransaction={(txId) => {
                setCalendarModalOpen(false);
                const matched = state.transactions.find((t) => t.id === txId);
                if (matched && onSelectTransaction) {
                  onSelectTransaction(matched);
                } else {
                  onNavigate('spending');
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Edit Overview Modal */}
      {editingTiles && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] bg-[#f4f4f6] dark:bg-zinc-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => setEditingTiles(false)}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">Atur Ringkasan</h3>
              <span className="w-10" />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center mb-4">
              Aktifkan atau nonaktifkan kartu. Gunakan panah untuk mengubah urutan.
            </p>

            {(['thisMonth', 'comingUp', 'yourMoney'] as const).map((sec) => {
              const secLabel =
                sec === 'thisMonth'
                  ? 'Bulan ini'
                  : sec === 'comingUp'
                  ? 'Mendatang'
                  : 'Keuangan Anda';
              const items = state.overviewTiles.filter((t) => t.section === sec);
              return (
                <div key={sec} className="mb-5">
                  <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2 px-1">
                    {secLabel}
                  </p>
                  <div className="rounded-3xl bg-white dark:bg-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-700/70 overflow-hidden">
                    {items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between px-4 py-3 gap-3"
                      >
                        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveTile(item.key, -1)}
                            aria-label={`Naikkan ${item.label}`}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveTile(item.key, 1)}
                            aria-label={`Turunkan ${item.label}`}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.enabled}
                            onClick={() => toggleTile(item.key)}
                            className={`w-12 h-7 rounded-full transition-colors p-0.5 flex items-center ${
                              item.enabled
                                ? 'bg-purple-700 justify-end'
                                : 'bg-zinc-300 dark:bg-zinc-600 justify-start'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
