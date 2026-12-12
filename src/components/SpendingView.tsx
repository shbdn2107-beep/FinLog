import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  CreditCard,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  Car,
  Home,
  HeartPulse,
  Monitor,
  Plane,
  Baby,
  X,
  Pencil,
} from 'lucide-react';
import type { TransactionItem } from '../types/finance';
import { formatFullDateID, formatNumberID, formatShortDateID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { generateTransactionReceiptPng, type GeneratedPngResult } from '../utils/sharePng';
import { PngShareModal } from './PngShareModal';

interface SpendingViewProps {
  transactions: TransactionItem[];
  hideAmounts: boolean;
  onOpenBudget: () => void;
  onToggleBilled: (txId: string) => void;
  onDeleteTransaction: (txId: string) => void;
  onEditTransaction: (tx: TransactionItem) => void;
  selectedTx: TransactionItem | null;
  onSelectTx: (tx: TransactionItem | null) => void;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Makanan':
      return <Utensils className="w-4 h-4 text-amber-600" />;
    case 'Transportasi':
      return <Car className="w-4 h-4 text-emerald-600" />;
    case 'Rumah Tangga':
      return <Home className="w-4 h-4 text-blue-600" />;
    case 'Kesehatan':
      return <HeartPulse className="w-4 h-4 text-teal-600" />;
    case 'Teknologi':
      return <Monitor className="w-4 h-4 text-sky-600" />;
    case 'Perjalanan':
      return <Plane className="w-4 h-4 text-pink-600" />;
    case 'Anak':
      return <Baby className="w-4 h-4 text-pink-600" />;
    case 'Fesyen':
      return <ShoppingBag className="w-4 h-4 text-orange-600" />;
    default:
      return <CreditCard className="w-4 h-4 text-zinc-600" />;
  }
}

export const SpendingView: React.FC<SpendingViewProps> = ({
  transactions,
  hideAmounts,
  onOpenBudget,
  onToggleBilled,
  onDeleteTransaction,
  onEditTransaction,
  selectedTx,
  onSelectTx,
}) => {
  const { lang, tx: tLang } = useLanguage();
  const [txTypeFilter, setTxTypeFilter] = useState<'expense' | 'income'>('expense');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const stats = useMemo(() => {
    const filtered = transactions.filter((t) => {
      if (txTypeFilter === 'expense') {
        if (t.type !== 'expense' || t.excludeFromSpending) return false;
      } else if (t.type !== 'income') {
        return false;
      }
      if (selectedDay && t.dateISO !== selectedDay) return false;
      if (
        searchTerm &&
        !t.title.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !t.category.toLowerCase().includes(searchTerm.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const totalAll = transactions
      .filter((t) => (txTypeFilter === 'expense' ? t.type === 'expense' && !t.excludeFromSpending : t.type === 'income'))
      .reduce((s, t) => s + t.amount, 0);

    const todayISO = '2026-12-09';
    const todayItems = transactions.filter(
      (t) =>
        t.dateISO === todayISO &&
        (txTypeFilter === 'expense' ? t.type === 'expense' && !t.excludeFromSpending : t.type === 'income')
    );
    const todaySum = todayItems.reduce((s, t) => s + t.amount, 0);
    const dailyAvg = Math.round(totalAll / 9);

    const reimburseTotal = transactions
      .filter((t) => t.reimbursed)
      .reduce((s, t) => s + t.amount, 0);

    const daySums: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === txTypeFilter && !tx.excludeFromSpending) {
        daySums[tx.dateISO] = (daySums[tx.dateISO] || 0) + tx.amount;
      }
    }

    const grouped: Record<string, TransactionItem[]> = {};
    const sorted = [...filtered].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    for (const tx of sorted) {
      if (!grouped[tx.dateISO]) grouped[tx.dateISO] = [];
      grouped[tx.dateISO].push(tx);
    }

    return {
      totalAll,
      todaySum,
      todayCount: todayItems.length,
      dailyAvg,
      reimburseTotal,
      daySums,
      grouped,
    };
  }, [transactions, txTypeFilter, selectedDay, searchTerm]);

  const monthsGrid = [
    { label: lang === 'en' ? 'OCT' : 'OKT', year: 2026, month: 10, days: 31 },
    { label: 'NOV', year: 2026, month: 11, days: 30 },
    { label: lang === 'en' ? 'DEC' : 'DES', year: 2026, month: 12, days: 31 },
  ];

  const handleOpenReceiptPng = async (item: TransactionItem) => {
    const res = await generateTransactionReceiptPng(item, lang);
    setPngPreview(res);
  };

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative inline-flex items-center max-w-full">
          <select
            aria-label={tLang('Filter jenis transaksi', 'Filter transaction type')}
            value={txTypeFilter}
            onChange={(e) => setTxTypeFilter(e.target.value as 'expense' | 'income')}
            className="appearance-none bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-full pl-4 pr-9 py-2 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white shadow-xs cursor-pointer max-w-full truncate"
          >
            <option value="expense">{tLang('Des 2026 · Pengeluaran', 'Dec 2026 · Expenses')}</option>
            <option value="income">{tLang('Des 2026 · Pemasukan', 'Dec 2026 · Income')}</option>
          </select>
          <ChevronDown className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-3" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSearch((v) => !v)}
            aria-label={tLang('Cari transaksi', 'Search transactions')}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shadow-xs"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenBudget}
            aria-label={tLang('Buka Anggaran', 'Open Budget')}
            className="px-3.5 h-9 sm:h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-white shadow-xs whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-4 h-4" />
            {tLang('Anggaran', 'Budget')}
          </button>
        </div>
      </div>

      {showSearch && (
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={tLang('Cari nama toko atau kategori...', 'Search merchant or category...')}
          className="w-full rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3 text-sm outline-none"
        />
      )}

      {/* 3-Month Heatmap Grid */}
      <div className="kasku-card p-3.5 sm:p-4 overflow-x-auto no-scrollbar">
        <div className="flex items-start justify-between gap-3 min-w-[280px]">
          <div className="flex gap-3 sm:gap-4 flex-1 justify-between">
            {monthsGrid.map((m) => (
              <div key={m.label} className="space-y-1.5">
                <p className="text-[11px] font-bold tracking-wide text-zinc-500 dark:text-zinc-400">
                  {m.label}
                </p>
                <div className="grid grid-rows-7 grid-flow-col gap-1">
                  {Array.from({ length: m.days }, (_, idx) => {
                    const day = idx + 1;
                    const iso = `${m.year}-${String(m.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const amt = stats.daySums[iso] || 0;
                    const isSelected = selectedDay === iso;
                    const isToday = iso === '2026-12-09';
                    let cellCls = 'bg-zinc-200/70 dark:bg-zinc-800';
                    if (amt > 1_000_000) cellCls = 'bg-purple-800 dark:bg-purple-500';
                    else if (amt > 300_000) cellCls = 'bg-purple-600 dark:bg-purple-400';
                    else if (amt > 0) cellCls = 'bg-purple-400 dark:bg-purple-300';

                    return (
                      <button
                        key={iso}
                        type="button"
                        title={`${iso}: ${formatNumberID(amt)}`}
                        onClick={() => setSelectedDay(isSelected ? null : iso)}
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[4px] transition-transform ${cellCls} ${
                          isSelected ? 'ring-2 ring-zinc-950 dark:ring-white scale-110' : ''
                        } ${isToday && amt === 0 ? 'ring-1 ring-zinc-900 dark:ring-zinc-200' : ''}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-col justify-between text-[9px] sm:text-[10px] font-medium text-zinc-400 pt-5 gap-1 shrink-0">
            <span>{tLang('Sen', 'Mon')}</span>
            <span>{tLang('Sel', 'Tue')}</span>
            <span>{tLang('Rab', 'Wed')}</span>
            <span>{tLang('Kam', 'Thu')}</span>
            <span>{tLang('Jum', 'Fri')}</span>
            <span>{tLang('Sab', 'Sat')}</span>
            <span>{tLang('Min', 'Sun')}</span>
          </div>
        </div>
        {selectedDay && (
          <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs gap-2">
            <span className="font-medium text-zinc-600 dark:text-zinc-300 truncate">
              {tLang('Menampilkan transaksi', 'Showing transactions')} {formatShortDateID(selectedDay)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="font-semibold text-purple-700 dark:text-purple-400 whitespace-nowrap shrink-0"
            >
              {tLang('Reset filter', 'Reset filter')}
            </button>
          </div>
        )}
      </div>

      {/* Totals Banner */}
      <div className="kasku-card px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-900 dark:text-white min-w-0">
          <span className="text-purple-700 dark:text-purple-400 font-extrabold shrink-0">Σ</span>
          <span className="truncate">
            {txTypeFilter === 'expense'
              ? tLang('Total pengeluaran', 'Total expenses')
              : tLang('Total pemasukan', 'Total income')}
          </span>
        </div>
        <span className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-white tabular-nums shrink-0">
          {mask(formatNumberID(stats.totalAll))}
        </span>
      </div>

      {/* Today & Daily Average Split */}
      <div className="kasku-card grid grid-cols-2 divide-x divide-zinc-100 dark:divide-zinc-800">
        <div className="p-3.5 sm:p-4 text-center min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{tLang('Hari ini', 'Today')}</p>
          <p className="text-lg sm:text-xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 truncate">
            {mask(formatNumberID(stats.todaySum))}
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5 tabular-nums">
            {stats.todayCount} {tLang('transaksi', 'txns')}
          </p>
        </div>
        <div className="p-3.5 sm:p-4 text-center min-w-0">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {tLang('Rata-rata harian', 'Daily average')}
          </p>
          <p className="text-lg sm:text-xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 truncate">
            {mask(formatNumberID(stats.dailyAvg))}
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">{tLang('selama 9 hari', 'over 9 days')}</p>
        </div>
      </div>

      {/* Reimburse Strip */}
      {stats.reimburseTotal > 0 && txTypeFilter === 'expense' && (
        <div className="kasku-card px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white min-w-0">
            <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">{tLang('Menunggu penggantian (Reimburse)', 'Pending Reimbursement')}</span>
          </div>
          <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white tabular-nums shrink-0">
            {mask(formatNumberID(stats.reimburseTotal))}
          </span>
        </div>
      )}

      {/* Transaction List Grouped by Date */}
      {Object.keys(stats.grouped).length === 0 ? (
        <div className="kasku-card p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {tLang('Belum ada transaksi yang sesuai filter.', 'No matching transactions found.')}
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(stats.grouped).map(([dateISO, items]) => {
            const daySum = items.reduce((s, t) => s + t.amount, 0);
            return (
              <div key={dateISO} className="space-y-2">
                <div className="flex items-center justify-between px-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <span>{formatShortDateID(dateISO)}</span>
                  <span className="tabular-nums">
                    {txTypeFilter === 'expense' ? '-' : '+'}
                    {mask(formatNumberID(daySum))}
                  </span>
                </div>
                <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
                  {items.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onSelectTx(tx)}
                      className="w-full px-3.5 sm:px-4 py-3.5 flex items-center justify-between gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-50 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                          {getCategoryIcon(tx.category)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {tx.cardName}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-xs sm:text-sm font-bold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-emerald-600'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {mask(formatNumberID(tx.amount))}
                        </span>
                        {tx.status === 'unbilled' && (
                          <p className="text-[10px] sm:text-[11px] font-medium text-amber-600">
                            {tLang('Belum tertagih', 'Unbilled')}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Transaction Detail Modal Sheet */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => onSelectTx(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectTx(null)}
                aria-label={tLang('Tutup detail transaksi', 'Close transaction detail')}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                {tLang('Transaksi', 'Transaction')}
              </h3>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenReceiptPng(selectedTx)}
                  aria-label={tLang('Bagikan Struk PNG', 'Share Receipt PNG')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-sky-600 dark:text-sky-400"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditTransaction(selectedTx)}
                  aria-label={tLang('Edit transaksi', 'Edit transaction')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-100/80 dark:bg-zinc-800 mx-auto flex items-center justify-center">
                {getCategoryIcon(selectedTx.category)}
              </div>
              <p className="text-base font-semibold text-zinc-700 dark:text-zinc-300 break-words px-2">
                {selectedTx.title}
              </p>
              <p
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
                  selectedTx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {selectedTx.type === 'income' ? '+' : '-'}
                {formatNumberID(selectedTx.amount)}
              </p>
            </div>

            <div className="rounded-3xl bg-white dark:bg-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-700/70 px-4 text-sm">
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tLang('Kategori', 'Category')}</span>
                <span className="font-semibold text-zinc-900 dark:text-white truncate text-right">
                  {selectedTx.category}
                  {selectedTx.subcategory ? ` · ${selectedTx.subcategory}` : ''}
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tLang('Dibayar dengan', 'Paid with')}</span>
                <span className="font-semibold text-zinc-900 dark:text-white truncate text-right">
                  {selectedTx.cardName}
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Status</span>
                <span
                  className={`font-semibold text-right ${
                    selectedTx.status === 'billed'
                      ? 'text-zinc-800 dark:text-zinc-200'
                      : 'text-amber-600'
                  }`}
                >
                  {selectedTx.status === 'billed' ? tLang('Tertagih', 'Billed') : tLang('Belum Tertagih', 'Unbilled')}
                </span>
              </div>
              {selectedTx.cashback ? (
                <div className="py-3.5 flex items-center justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Cashback</span>
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    +{formatNumberID(selectedTx.cashback)}
                  </span>
                </div>
              ) : null}
              {selectedTx.pointsEarned ? (
                <div className="py-3.5 flex items-center justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tLang('Poin diperoleh', 'Points earned')}</span>
                  <span className="font-semibold text-amber-600 tabular-nums">
                    +{selectedTx.pointsEarned} {tLang('poin', 'pts')}
                  </span>
                </div>
              ) : null}
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tLang('Sumber', 'Source')}</span>
                <span className="font-semibold text-purple-700 dark:text-purple-400 inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {selectedTx.source}
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tLang('Ditambahkan', 'Added on')}</span>
                <span className="font-semibold text-zinc-900 dark:text-white text-right text-xs sm:text-sm">
                  {formatFullDateID(selectedTx.dateISO, selectedTx.timeLabel)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleOpenReceiptPng(selectedTx)}
                className="w-full h-12 rounded-full bg-sky-600 text-white text-sm font-extrabold shadow-sm flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                {tLang('Bagikan Struk (PNG)', 'Share Receipt (PNG)')}
              </button>
              <button
                type="button"
                onClick={() => onToggleBilled(selectedTx.id)}
                className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold shadow-sm"
              >
                {selectedTx.status === 'billed'
                  ? tLang('Tandai Belum Tertagih', 'Mark as Unbilled')
                  : tLang('Tandai Sudah Tertagih', 'Mark as Billed')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTransaction(selectedTx.id);
                  onSelectTx(null);
                }}
                className="w-full h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-sm font-bold flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {tLang('Hapus Transaksi', 'Delete Transaction')}
              </button>
            </div>
          </div>
        </div>
      )}

      <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
    </div>
  );
};
