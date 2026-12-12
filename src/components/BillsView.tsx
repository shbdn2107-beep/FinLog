import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  History,
  Layers,
  Pencil,
  Plus,
  Share2,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import type { BillItem, CardColorTheme, FinanceState } from '../types/finance';
import { formatNumberID, formatShortDateID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { generateBillPng, type GeneratedPngResult } from '../utils/sharePng';
import { BillProviderIcon } from './BrandIcons';
import { FinancialCalendar } from './FinancialCalendar';
import { PngShareModal } from './PngShareModal';
import { StackedCardDeck, VisualCardSurface, type StackedDeckItem } from './StackedCardDeck';

interface BillsViewProps {
  bills: BillItem[];
  fullState?: FinanceState;
  hideAmounts: boolean;
  onToggleHide: () => void;
  dismissedAlerts: string[];
  onTogglePaid: (billId: string) => void;
  onUpdateBillAmount: (billId: string, newAmount: number) => void;
  onDismissAlert: (billId: string) => void;
  onEditBill: (bill: BillItem) => void;
  onDeleteBill: (billId: string) => void;
  onAddBill: () => void;
}

const BILL_TO_CARD_COLOR: Record<BillItem['colorTheme'], CardColorTheme> = {
  emerald: 'emerald-luxe',
  sky: 'krom-blue',
  crimson: 'crimson-velvet',
  slate: 'cash-slate',
  violet: 'violet-dusk',
  amber: 'dbs-fresh',
  teal: 'gopay-teal',
};

export const BillsView: React.FC<BillsViewProps> = ({
  bills,
  fullState,
  hideAmounts,
  onToggleHide,
  dismissedAlerts,
  onTogglePaid,
  onUpdateBillAmount,
  onDismissAlert,
  onEditBill,
  onDeleteBill,
  onAddBill,
}) => {
  const { lang, tx } = useLanguage();
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [sortBy, setSortBy] = useState<'due' | 'amount'>('due');
  const [detailBillId, setDetailBillId] = useState<string | null>(null);
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const calendarState: FinanceState = useMemo(
    () =>
      fullState || {
        totalBudget: 0,
        repeatBudgetMonthly: true,
        mainCurrency: 'IDR',
        startPage: 'bills',
        overviewTiles: [],
        incomeCategories: [],
        expenseCategories: [],
        assetCategories: [],
        billChangeAlertsDismissed: dismissedAlerts,
        cards: [],
        transactions: [],
        bills,
        budgets: [],
        goals: [],
        assets: [],
        debts: [],
        installments: [],
        splitBills: [],
        debtReceivables: [],
        netWorthTimeline: [],
      },
    [fullState, bills, dismissedAlerts]
  );

  const handleShareBill = async (bill: BillItem) => {
    const res = await generateBillPng(bill, lang);
    setPngPreview(res);
  };

  const stats = useMemo(() => {
    const monthlyBills = bills.filter((b) => b.frequency === 'monthly' || b.dueMonth === 12);
    const total = monthlyBills.reduce((s, b) => s + b.amount, 0);
    const paid = monthlyBills.filter((b) => b.isPaid).reduce((s, b) => s + b.amount, 0);
    const leftToPay = Math.max(0, total - paid);
    const paidPct = total > 0 ? Math.round((paid / total) * 100) : 0;

    const sorted = [...bills].sort((a, b) =>
      sortBy === 'due' ? a.dueDay - b.dueDay : b.amount - a.amount
    );

    const priceAlertBill = bills.find(
      (b) => b.priceAlertOldAmount && !dismissedAlerts.includes(b.id)
    );

    return { total, paid, leftToPay, paidPct, sorted, priceAlertBill };
  }, [bills, sortBy, dismissedAlerts]);

  const detailBill = bills.find((b) => b.id === detailBillId) || null;

  const mapBillsToDeck = (list: BillItem[]): StackedDeckItem[] =>
    list.map((bill) => {
      const daysLeft = Math.max(0, bill.dueDay - 9);
      return {
        id: bill.id,
        colorTheme: BILL_TO_CARD_COLOR[bill.colorTheme] || 'emerald-luxe',
        topLeftIcon: <BillProviderIcon name={bill.name} provider={bill.provider} size="sm" />,
        topLeftTitle: bill.name,
        topLeftSubtitle: `${bill.category} · ${bill.cardName}`,
        topRightBadge: bill.isPaid
          ? 'Lunas'
          : bill.frequency === 'yearly'
          ? 'Tahunan'
          : `${daysLeft} hari lagi`,
        mainLabel: `Jatuh tempo tgl ${bill.dueDay} ${bill.frequency === 'monthly' ? 'tiap bulan' : 'Des'}`,
        mainValue: mask(`Rp ${formatNumberID(bill.amount)}`),
        bottomLeftText: bill.autoDebit ? 'Auto-debit aktif' : 'Bayar manual',
        bottomRightText: bill.platform,
        cardChip: false,
      };
    });

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-white whitespace-nowrap">
          {tx('Des 2026 · Bulanan', 'Dec 2026 · Monthly')}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-full p-1">
            <button
              type="button"
              onClick={() => setSortBy((s) => (s === 'due' ? 'amount' : 'due'))}
              aria-label={tx('Urutkan tagihan', 'Sort bills')}
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <ArrowDownUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={tx('Tampilan tumpukan kartu', 'Stacked card view')}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                viewMode === 'list'
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-label={tx('Tampilan kalender', 'Calendar view')}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onAddBill}
            className="px-3.5 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {tx('Tambah Tagihan', 'Add Bill')}
          </button>
        </div>
      </div>

      {viewMode === 'list' ? (
        <>
          {/* Left to pay Summary Card */}
          <div className="kasku-card p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Sisa harus dibayar</p>
                <div className="flex items-center gap-2.5 mt-1">
                  <p className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white tabular-nums">
                    {mask(formatNumberID(stats.leftToPay))}
                  </p>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {stats.paidPct}% lunas
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleHide}
                aria-label="Sembunyikan nominal tagihan"
                className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
              >
                {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>

            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Total tagihan</span>
                <span className="font-bold tabular-nums">{mask(formatNumberID(stats.total))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Sudah dibayar</span>
                <span className="font-bold tabular-nums">{mask(formatNumberID(stats.paid))}</span>
              </div>
            </div>
          </div>

          {/* Smart Price Change Alert Banner */}
          {stats.priceAlertBill && (
            <div className="kasku-card p-4 space-y-2 border border-zinc-200/80 dark:border-zinc-800">
              <div className="flex items-start gap-2.5">
                <TrendingDown className="w-4 h-4 text-zinc-700 dark:text-zinc-300 mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-bold">{stats.priceAlertBill.name} berubah</p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                    {stats.priceAlertBill.cardName} membayar{' '}
                    {formatNumberID(stats.priceAlertBill.priceAlertOldAmount || 0)} pada 4 Des.
                    Nominal tagihan saat ini {formatNumberID(stats.priceAlertBill.amount)}.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 pl-6 text-xs font-bold">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBillAmount(
                      stats.priceAlertBill!.id,
                      stats.priceAlertBill!.priceAlertOldAmount || stats.priceAlertBill!.amount
                    )
                  }
                  className="text-zinc-950 dark:text-white underline underline-offset-2"
                >
                  Perbarui tagihan ke {formatNumberID(stats.priceAlertBill.priceAlertOldAmount || 0)}
                </button>
                <button
                  type="button"
                  onClick={() => onDismissAlert(stats.priceAlertBill!.id)}
                  className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  Abaikan
                </button>
              </div>
            </div>
          )}

          {/* Stacked Bills Deck */}
          <StackedCardDeck
            items={mapBillsToDeck(stats.sorted)}
            emptyText="Belum ada tagihan rutin."
            onPreview={(id) => setDetailBillId(id)}
            onEdit={(id) => {
              const b = bills.find((x) => x.id === id);
              if (b) onEditBill(b);
            }}
            onHistory={(id) => setDetailBillId(id)}
            primaryActionLabel={(id) => {
              const b = bills.find((x) => x.id === id);
              return b?.isPaid ? 'Batal Lunas' : 'Tandai Lunas';
            }}
            onPrimaryAction={onTogglePaid}
            onDelete={onDeleteBill}
          />
        </>
      ) : (
        /* Full Interactive Bills & Future/History Calendar View */
        <FinancialCalendar
          state={calendarState}
          hideAmounts={hideAmounts}
          defaultFilter="bills"
          onSelectBill={(billId) => setDetailBillId(billId)}
        />
      )}

      {/* Bill Preview & History Sheet */}
      {detailBill && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setDetailBillId(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDetailBillId(null)}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold truncate">{tx('Pratinjau Tagihan', 'Bill Preview')}</h3>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleShareBill(detailBill)}
                  aria-label={tx('Bagikan PNG', 'Share PNG')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailBill;
                    setDetailBillId(null);
                    onEditBill(target);
                  }}
                  aria-label={tx('Edit tagihan', 'Edit bill')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>

            <VisualCardSurface
              item={{
                id: detailBill.id,
                colorTheme: BILL_TO_CARD_COLOR[detailBill.colorTheme] || 'emerald-luxe',
                topLeftIcon: <BillProviderIcon name={detailBill.name} provider={detailBill.provider} size="sm" />,
                topLeftTitle: detailBill.name,
                topLeftSubtitle: `${detailBill.category} · ${detailBill.platform}`,
                topRightBadge: detailBill.isPaid ? tx('Lunas', 'Paid') : tx('Belum Lunas', 'Unpaid'),
                mainLabel: tx('Nominal Tagihan', 'Bill Amount'),
                mainValue: mask(`Rp ${formatNumberID(detailBill.amount)}`),
                bottomLeftText: `${tx('Tanggal', 'Day')} ${detailBill.dueDay} ${detailBill.frequency === 'monthly' ? tx('tiap bulan', 'monthly') : tx('Des', 'Dec')}`,
                bottomRightText: detailBill.cardName,
                cardChip: false,
              }}
              isSelected
            />

            <div className="rounded-3xl bg-white dark:bg-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-700 overflow-hidden text-sm">
              <div className="px-4 py-3 flex justify-between gap-2">
                <span className="text-zinc-500 shrink-0">{tx('Status', 'Status')}</span>
                <span className={`font-bold text-right truncate ${detailBill.isPaid ? 'text-emerald-600' : ''}`}>
                  {detailBill.isPaid ? tx('Sudah dibayar', 'Paid') : tx('Belum dibayar', 'Unpaid')}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2">
                <span className="text-zinc-500 shrink-0">Auto-debit</span>
                <span className="font-semibold text-right truncate">{detailBill.autoDebit ? tx('Aktif', 'Active') : tx('Tidak', 'Off')}</span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2">
                <span className="text-zinc-500 shrink-0">{tx('Sumber Pembayaran', 'Payment Source')}</span>
                <span className="font-semibold text-right truncate min-w-0">{detailBill.cardName}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                {tx('Riwayat Pembayaran Tagihan', 'Bill Payment History')}
              </p>
              {detailBill.history && detailBill.history.length > 0 ? (
                <div className="space-y-1.5">
                  {detailBill.history.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-2xl bg-white dark:bg-zinc-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{h.title}</p>
                        <p className="text-zinc-500 truncate">
                          {formatShortDateID(h.dateISO)}
                          {h.cardName ? ` · ${h.cardName}` : ''}
                        </p>
                      </div>
                      <span className="font-extrabold tabular-nums text-rose-600 shrink-0">
                        -{mask(`Rp ${formatNumberID(h.amount)}`)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white dark:bg-zinc-800 text-xs text-zinc-500 text-center">
                  {tx('Belum ada riwayat pembayaran tagihan ini.', 'No payment history for this bill yet.')}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onTogglePaid(detailBill.id)}
                className="flex-1 min-w-[140px] h-11 px-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Check className="w-4 h-4 shrink-0" />
                {detailBill.isPaid ? tx('Tandai Belum Lunas', 'Mark Unpaid') : tx('Tandai Lunas', 'Mark Paid')}
              </button>
              <button
                type="button"
                onClick={() => void handleShareBill(detailBill)}
                className="px-3.5 h-11 rounded-full bg-white dark:bg-zinc-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailBill;
                  setDetailBillId(null);
                  onEditBill(target);
                }}
                className="px-3.5 h-11 rounded-full bg-white dark:bg-zinc-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = detailBill.id;
                  setDetailBillId(null);
                  onDeleteBill(id);
                }}
                aria-label={tx('Hapus tagihan', 'Delete bill')}
                className="w-11 h-11 rounded-full bg-white dark:bg-zinc-800 text-rose-600 flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
    </div>
  );
};
