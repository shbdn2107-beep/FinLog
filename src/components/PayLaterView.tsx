import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  History,
  Layers,
  Pencil,
  Plus,
  Receipt,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CardAccount,
  DebtReceivableItem,
  HistoryLogEntry,
  InstallmentPlan,
  SplitBillItem,
  TransactionItem,
} from '../types/finance';
import { formatFullDateID, formatNumberID, formatShortDateID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import {
  generateCardSummaryPng,
  generateDebtReceivablePng,
  generateInstallmentPng,
  generateSplitBillPng,
  type GeneratedPngResult,
} from '../utils/sharePng';
import { BankProviderLogo } from './BrandIcons';
import { PngShareModal } from './PngShareModal';
import { StackedCardDeck, VisualCardSurface, type StackedDeckItem } from './StackedCardDeck';

interface PayLaterViewProps {
  cards: CardAccount[];
  transactions: TransactionItem[];
  installments: InstallmentPlan[];
  splitBills: SplitBillItem[];
  debtReceivables: DebtReceivableItem[];
  hideAmounts: boolean;
  onToggleHide: () => void;
  onAddPayLaterCard: () => void;
  onEditCard: (card: CardAccount) => void;
  onDeleteCard: (cardId: string) => void;
  onAddInstallment: () => void;
  onEditInstallment: (item: InstallmentPlan) => void;
  onPayInstallment: (id: string) => void;
  onDeleteInstallment: (id: string) => void;
  onAddSplitBill: () => void;
  onEditSplitBill: (item: SplitBillItem) => void;
  onToggleSplitParticipant: (splitBillId: string, participantId: string) => void;
  onDeleteSplitBill: (id: string) => void;
  onAddDebtReceivable: () => void;
  onEditDebtReceivable: (item: DebtReceivableItem) => void;
  onPayDebtReceivable: (id: string, amount: number) => void;
  onDeleteDebtReceivable: (id: string) => void;
}

type PayLaterTab = 'cards' | 'installments' | 'splitbills' | 'debtreceivable';

function HistoryTimeline({ entries, hideAmounts }: { entries: HistoryLogEntry[]; hideAmounts: boolean }) {
  if (!entries || entries.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 text-xs text-zinc-500 text-center">
        Belum ada riwayat aktivitas tercatat.
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {entries.map((entry) => (
        <div
          key={entry.id}
          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">{entry.title}</p>
            <p className="text-[11px] text-zinc-500 truncate">
              {formatShortDateID(entry.dateISO)}
              {entry.cardName ? ` · ${entry.cardName}` : ''}
              {entry.note ? ` · ${entry.note}` : ''}
            </p>
          </div>
          <span
            className={`text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
              entry.kind === 'in'
                ? 'text-emerald-600'
                : entry.kind === 'out'
                ? 'text-rose-600'
                : 'text-zinc-700 dark:text-zinc-300'
            }`}
          >
            {hideAmounts
              ? '••••••'
              : `${entry.kind === 'in' ? '+' : entry.kind === 'out' ? '-' : ''}Rp ${formatNumberID(entry.amount)}`}
          </span>
        </div>
      ))}
    </div>
  );
}

export const PayLaterView: React.FC<PayLaterViewProps> = ({
  cards,
  transactions,
  installments,
  splitBills,
  debtReceivables,
  hideAmounts,
  onToggleHide,
  onAddPayLaterCard,
  onEditCard,
  onDeleteCard,
  onAddInstallment,
  onEditInstallment,
  onPayInstallment,
  onDeleteInstallment,
  onAddSplitBill,
  onEditSplitBill,
  onToggleSplitParticipant,
  onDeleteSplitBill,
  onAddDebtReceivable,
  onEditDebtReceivable,
  onPayDebtReceivable,
  onDeleteDebtReceivable,
}) => {
  const { lang, tx: tLang } = useLanguage();
  const [tab, setTab] = useState<PayLaterTab>('cards');
  const [drFilter, setDrFilter] = useState<'all' | 'debt' | 'receivable'>('all');
  const [previewCard, setPreviewCard] = useState<CardAccount | null>(null);
  const [previewInstallment, setPreviewInstallment] = useState<InstallmentPlan | null>(null);
  const [previewSplit, setPreviewSplit] = useState<SplitBillItem | null>(null);
  const [previewDr, setPreviewDr] = useState<DebtReceivableItem | null>(null);
  const [partialPayAmount, setPartialPayAmount] = useState('500000');
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const paylaterCards = useMemo(
    () => cards.filter((c) => c.type === 'paylater'),
    [cards]
  );

  const summary = useMemo(() => {
    const totalLimit = paylaterCards.reduce((s, c) => s + c.limitAmount, 0);
    const totalRemaining = paylaterCards.reduce((s, c) => s + c.balance, 0);
    const totalUsed = Math.max(0, totalLimit - totalRemaining);
    const monthlyInstallments = installments
      .filter((i) => i.paidMonths < i.tenorMonths)
      .reduce((s, i) => s + i.monthlyAmount, 0);
    const splitReceivable = splitBills.reduce(
      (s, sb) => s + sb.participants.filter((p) => !p.isPaid).reduce((ps, p) => ps + p.amount, 0),
      0
    );
    const totalUtang = debtReceivables
      .filter((d) => d.kind === 'debt' && d.status === 'active')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const totalPiutang = debtReceivables
      .filter((d) => d.kind === 'receivable' && d.status === 'active')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

    return {
      totalLimit,
      totalRemaining,
      totalUsed,
      monthlyInstallments,
      splitReceivable,
      totalUtang,
      totalPiutang,
    };
  }, [paylaterCards, installments, splitBills, debtReceivables]);

  const cardDeckItems: StackedDeckItem[] = paylaterCards.map((c) => {
    const used = Math.max(0, c.limitAmount - c.balance);
    const pct = c.limitAmount > 0 ? Math.round((used / c.limitAmount) * 100) : 0;
    return {
      id: c.id,
      colorTheme: c.themeVariant,
      topLeftIcon: <BankProviderLogo name={c.name} bank={c.bank} size="sm" />,
      topLeftTitle: c.name,
      topLeftSubtitle: `${c.bank} · Jatuh tempo tgl ${c.dueDay || 25}`,
      topRightBadge: `Terpakai ${pct}%`,
      mainLabel: 'Sisa Limit Tersedia',
      mainValue: mask(`Rp ${formatNumberID(c.balance)}`),
      bottomLeftText: `Limit ${mask(`Rp ${formatNumberID(c.limitAmount)}`)}`,
      bottomRightText: `Bunga ${c.interestRate ?? 2.0}%/bln`,
    };
  });

  const installmentDeckItems: StackedDeckItem[] = installments.map((inst) => {
    const remainingMonths = Math.max(0, inst.tenorMonths - inst.paidMonths);
    const remainingVal = remainingMonths * inst.monthlyAmount;
    return {
      id: inst.id,
      colorTheme: inst.colorTheme,
      topLeftIcon: <BankProviderLogo name={inst.provider} bank={inst.provider} size="sm" />,
      topLeftTitle: inst.title,
      topLeftSubtitle: `${inst.provider} · Tenor ${inst.paidMonths}/${inst.tenorMonths} bln`,
      topRightBadge: remainingMonths === 0 ? 'Lunas' : `${remainingMonths}x lagi`,
      mainLabel: 'Angsuran per Bulan',
      mainValue: mask(`Rp ${formatNumberID(inst.monthlyAmount)}`),
      bottomLeftText: `Sisa tagihan ${mask(`Rp ${formatNumberID(remainingVal)}`)}`,
      bottomRightText: `Jatuh tempo tgl ${inst.dueDay}`,
    };
  });

  const splitDeckItems: StackedDeckItem[] = splitBills.map((sb) => {
    const unpaidCount = sb.participants.filter((p) => !p.isPaid).length;
    const unpaidTotal = sb.participants
      .filter((p) => !p.isPaid)
      .reduce((s, p) => s + p.amount, 0);
    return {
      id: sb.id,
      colorTheme: sb.colorTheme,
      topLeftIcon: (
        <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" />
        </div>
      ),
      topLeftTitle: sb.title,
      topLeftSubtitle: `${sb.merchant} · ${formatShortDateID(sb.dateISO)}`,
      topRightBadge: unpaidCount === 0 ? 'Semua Lunas' : `${unpaidCount} belum bayar`,
      mainLabel: 'Belum Terkumpul',
      mainValue: mask(`Rp ${formatNumberID(unpaidTotal)}`),
      bottomLeftText: `Total ${mask(`Rp ${formatNumberID(sb.totalAmount)}`)}`,
      bottomRightText: `${sb.participants.length + 1} orang`,
    };
  });

  const filteredDr = debtReceivables.filter((item) =>
    drFilter === 'all' ? true : item.kind === drFilter
  );

  const drDeckItems: StackedDeckItem[] = filteredDr.map((item) => {
    const remaining = Math.max(0, item.totalAmount - item.paidAmount);
    return {
      id: item.id,
      colorTheme: item.colorTheme,
      topLeftIcon: (
        <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          {item.kind === 'debt' ? (
            <ArrowUpRight className="w-4 h-4" />
          ) : (
            <ArrowDownLeft className="w-4 h-4" />
          )}
        </div>
      ),
      topLeftTitle: `${item.kind === 'debt' ? 'Utang' : 'Piutang'}: ${item.personOrEntity}`,
      topLeftSubtitle: `${item.title} · Tempo ${formatShortDateID(item.dueDateISO)}`,
      topRightBadge: remaining === 0 ? 'Lunas' : item.kind === 'debt' ? 'Wajib Bayar' : 'Tagih',
      mainLabel: remaining === 0 ? 'Status' : 'Sisa Nominal',
      mainValue: remaining === 0 ? 'Lunas' : mask(`Rp ${formatNumberID(remaining)}`),
      bottomLeftText: `Awal ${mask(`Rp ${formatNumberID(item.totalAmount)}`)}`,
      bottomRightText: `Terbayar ${mask(`Rp ${formatNumberID(item.paidAmount)}`)}`,
    };
  });

  // Live synced preview lookup
  const activePreviewSplit = previewSplit
    ? splitBills.find((s) => s.id === previewSplit.id) || previewSplit
    : null;
  const activePreviewInstallment = previewInstallment
    ? installments.find((i) => i.id === previewInstallment.id) || previewInstallment
    : null;
  const activePreviewDr = previewDr
    ? debtReceivables.find((d) => d.id === previewDr.id) || previewDr
    : null;
  const activePreviewCard = previewCard
    ? paylaterCards.find((c) => c.id === previewCard.id) || previewCard
    : null;

  return (
    <div className="space-y-4">
      {/* Top KPI Summary Card */}
      <div className="kasku-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-zinc-500">Sisa Limit PayLater Digital</p>
            <p className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white tabular-nums mt-0.5">
              {mask(`Rp ${formatNumberID(summary.totalRemaining)}`)}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleHide}
            aria-label="Sembunyikan angka"
            className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
          >
            {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-xs">
          <div className="min-w-0">
            <p className="text-zinc-500 font-medium truncate">{tLang('Terpakai', 'Used')}</p>
            <p className="font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 truncate">
              {mask(`Rp ${formatNumberID(summary.totalUsed)}`)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-zinc-500 font-medium truncate">{tLang('Cicilan / Bln', 'Installments / mo')}</p>
            <p className="font-extrabold text-amber-600 tabular-nums mt-0.5 truncate">
              {mask(`Rp ${formatNumberID(summary.monthlyInstallments)}`)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-zinc-500 font-medium truncate">{tLang('Piutang Split Bill', 'Split Bill Due')}</p>
            <p className="font-extrabold text-emerald-600 tabular-nums mt-0.5 truncate">
              {mask(`Rp ${formatNumberID(summary.splitReceivable)}`)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-zinc-500 font-medium truncate">{tLang('Utang / Piutang', 'Debt / Receivable')}</p>
            <p className="font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 break-words text-[11px] sm:text-xs">
              {mask(`Rp ${formatNumberID(summary.totalUtang)}`)} / {mask(`Rp ${formatNumberID(summary.totalPiutang)}`)}
            </p>
          </div>
        </div>
      </div>

      {/* Crucial PayLater Hub Menu Tabs + Action Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 overflow-x-auto max-w-full">
          {(
            [
              { id: 'cards', label: 'Kartu PayLater', icon: <CreditCard className="w-3.5 h-3.5" /> },
              { id: 'installments', label: 'Cicilan', icon: <Layers className="w-3.5 h-3.5" /> },
              { id: 'splitbills', label: 'Split Bill', icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'debtreceivable', label: 'Utang & Piutang', icon: <Receipt className="w-3.5 h-3.5" /> },
            ] as { id: PayLaterTab; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (tab === 'cards') onAddPayLaterCard();
            else if (tab === 'installments') onAddInstallment();
            else if (tab === 'splitbills') onAddSplitBill();
            else onAddDebtReceivable();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          {tab === 'cards'
            ? 'Tambah PayLater'
            : tab === 'installments'
            ? 'Tambah Cicilan'
            : tab === 'splitbills'
            ? 'Buat Split Bill'
            : 'Catat Utang/Piutang'}
        </button>
      </div>

      {/* Tab 1: PayLater Digital Cards Stack */}
      {tab === 'cards' && (
        <StackedCardDeck
          items={cardDeckItems}
          emptyText="Belum ada kartu PayLater digital."
          onPreview={(id) => {
            const c = paylaterCards.find((x) => x.id === id);
            if (c) setPreviewCard(c);
          }}
          onEdit={(id) => {
            const c = paylaterCards.find((x) => x.id === id);
            if (c) onEditCard(c);
          }}
          onHistory={(id) => {
            const c = paylaterCards.find((x) => x.id === id);
            if (c) setPreviewCard(c);
          }}
          onDelete={onDeleteCard}
        />
      )}

      {/* Tab 2: Cicilan Stack */}
      {tab === 'installments' && (
        <StackedCardDeck
          items={installmentDeckItems}
          emptyText="Belum ada cicilan aktif."
          onPreview={(id) => {
            const item = installments.find((x) => x.id === id);
            if (item) setPreviewInstallment(item);
          }}
          onEdit={(id) => {
            const item = installments.find((x) => x.id === id);
            if (item) onEditInstallment(item);
          }}
          onHistory={(id) => {
            const item = installments.find((x) => x.id === id);
            if (item) setPreviewInstallment(item);
          }}
          primaryActionLabel={(id) => {
            const item = installments.find((x) => x.id === id);
            if (!item || item.paidMonths >= item.tenorMonths) return null;
            return 'Bayar 1x';
          }}
          onPrimaryAction={onPayInstallment}
          onDelete={onDeleteInstallment}
        />
      )}

      {/* Tab 3: Split Bill Stack */}
      {tab === 'splitbills' && (
        <StackedCardDeck
          items={splitDeckItems}
          emptyText="Belum ada catatan split bill."
          onPreview={(id) => {
            const item = splitBills.find((x) => x.id === id);
            if (item) setPreviewSplit(item);
          }}
          onEdit={(id) => {
            const item = splitBills.find((x) => x.id === id);
            if (item) onEditSplitBill(item);
          }}
          onHistory={(id) => {
            const item = splitBills.find((x) => x.id === id);
            if (item) setPreviewSplit(item);
          }}
          onDelete={onDeleteSplitBill}
        />
      )}

      {/* Tab 4: Utang & Piutang Stack */}
      {tab === 'debtreceivable' && (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'debt', label: 'Utang Saya' },
                { id: 'receivable', label: 'Piutang (Tagih)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDrFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  drFilter === f.id
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <StackedCardDeck
            items={drDeckItems}
            emptyText="Belum ada catatan utang atau piutang."
            onPreview={(id) => {
              const item = debtReceivables.find((x) => x.id === id);
              if (item) {
                setPreviewDr(item);
                setPartialPayAmount(String(Math.min(500_000, Math.max(0, item.totalAmount - item.paidAmount))));
              }
            }}
            onEdit={(id) => {
              const item = debtReceivables.find((x) => x.id === id);
              if (item) onEditDebtReceivable(item);
            }}
            onHistory={(id) => {
              const item = debtReceivables.find((x) => x.id === id);
              if (item) setPreviewDr(item);
            }}
            primaryActionLabel={(id) => {
              const item = debtReceivables.find((x) => x.id === id);
              if (!item || item.totalAmount <= item.paidAmount) return null;
              return item.kind === 'debt' ? 'Bayar' : 'Terima';
            }}
            onPrimaryAction={(id) => {
              const item = debtReceivables.find((x) => x.id === id);
              if (!item) return;
              const rem = Math.max(0, item.totalAmount - item.paidAmount);
              onPayDebtReceivable(id, Math.min(rem, 500_000));
            }}
            onDelete={onDeleteDebtReceivable}
          />
        </div>
      )}

      {/* Preview Modal: PayLater Card */}
      {activePreviewCard && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPreviewCard(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Pratinjau Kartu PayLater</h3>
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <VisualCardSurface
              item={{
                id: activePreviewCard.id,
                colorTheme: activePreviewCard.themeVariant,
                topLeftIcon: <BankProviderLogo name={activePreviewCard.name} bank={activePreviewCard.bank} size="sm" />,
                topLeftTitle: activePreviewCard.name,
                topLeftSubtitle: `${activePreviewCard.bank} · Jatuh tempo tgl ${activePreviewCard.dueDay || 25}`,
                mainLabel: 'Sisa Limit',
                mainValue: mask(`Rp ${formatNumberID(activePreviewCard.balance)}`),
                bottomLeftText: `Limit ${mask(`Rp ${formatNumberID(activePreviewCard.limitAmount)}`)}`,
                bottomRightText: `Bunga ${activePreviewCard.interestRate ?? 2.0}%/bln`,
              }}
            />

            <div className="grid grid-cols-2 gap-3 text-xs p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900">
              <div>
                <p className="text-zinc-500">Terpakai Bulan Ini</p>
                <p className="font-bold tabular-nums mt-0.5">
                  {mask(`Rp ${formatNumberID(activePreviewCard.usedThisMonth)}`)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Tanggal Aktif</p>
                <p className="font-bold mt-0.5">
                  {activePreviewCard.openedDateISO
                    ? formatFullDateID(activePreviewCard.openedDateISO)
                    : '-'}
                </p>
              </div>
              {activePreviewCard.notes && (
                <div className="col-span-2">
                  <p className="text-zinc-500">Catatan</p>
                  <p className="font-medium mt-0.5">{activePreviewCard.notes}</p>
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-extrabold flex items-center gap-1.5 mb-2">
                <History className="w-3.5 h-3.5" />
                Riwayat Kartu & Transaksi Terkait
              </p>
              <HistoryTimeline
                hideAmounts={hideAmounts}
                entries={[
                  ...(activePreviewCard.history || []),
                  ...transactions
                    .filter((t) => t.cardId === activePreviewCard.id || t.cardName === activePreviewCard.name)
                    .slice(0, 5)
                    .map((t) => ({
                      id: t.id,
                      dateISO: t.dateISO,
                      title: t.title,
                      amount: t.amount,
                      kind: (t.type === 'income' ? 'in' : 'out') as 'in' | 'out',
                      note: t.category,
                    })),
                ]}
              />
            </div>

            <div className="flex items-center gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={async () => {
                  const res = await generateCardSummaryPng(activePreviewCard, lang);
                  setPngPreview(res);
                }}
                className="px-4 py-2.5 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                {tLang('Bagikan PNG', 'Share PNG')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = activePreviewCard;
                  setPreviewCard(null);
                  onEditCard(target);
                }}
                className="flex-1 py-2.5 px-4 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                {tLang('Edit Kartu', 'Edit Card')}
              </button>
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                className="px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold whitespace-nowrap"
              >
                {tLang('Tutup', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal: Cicilan */}
      {activePreviewInstallment && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPreviewInstallment(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold truncate">{tLang('Pratinjau Cicilan', 'Installment Preview')}</h3>
              <button
                type="button"
                onClick={() => setPreviewInstallment(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <VisualCardSurface
              item={{
                id: activePreviewInstallment.id,
                colorTheme: activePreviewInstallment.colorTheme,
                topLeftIcon: (
                  <BankProviderLogo
                    name={activePreviewInstallment.provider}
                    bank={activePreviewInstallment.provider}
                    size="sm"
                  />
                ),
                topLeftTitle: activePreviewInstallment.title,
                topLeftSubtitle: `${activePreviewInstallment.provider} · ${tLang('Bunga', 'Rate')} ${activePreviewInstallment.interestRatePct}%`,
                topRightBadge: `${tLang('Cicilan ke-', 'Term ')}${activePreviewInstallment.paidMonths}/${activePreviewInstallment.tenorMonths}`,
                mainLabel: tLang('Angsuran per Bulan', 'Monthly Payment'),
                mainValue: mask(`Rp ${formatNumberID(activePreviewInstallment.monthlyAmount)}`),
                bottomLeftText: `${tLang('Sisa', 'Left')} ${mask(`Rp ${formatNumberID(Math.max(0, activePreviewInstallment.tenorMonths - activePreviewInstallment.paidMonths) * activePreviewInstallment.monthlyAmount)}`)}`,
                bottomRightText: `${tLang('Tempo Tgl', 'Due')} ${activePreviewInstallment.dueDay}`,
              }}
            />

            <div className="space-y-2 p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900">
              <div className="flex justify-between text-xs font-bold gap-2">
                <span>
                  {tLang(
                    `Cicilan ke-${activePreviewInstallment.paidMonths} dari ${activePreviewInstallment.tenorMonths}`,
                    `Installment ${activePreviewInstallment.paidMonths} of ${activePreviewInstallment.tenorMonths}`
                  )}
                </span>
                <span className="tabular-nums shrink-0">
                  {Math.round(
                    (activePreviewInstallment.paidMonths / Math.max(1, activePreviewInstallment.tenorMonths)) * 100
                  )}
                  %
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (activePreviewInstallment.paidMonths / Math.max(1, activePreviewInstallment.tenorMonths)) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
              {activePreviewInstallment.notes && (
                <p className="text-xs text-zinc-500 pt-1">{activePreviewInstallment.notes}</p>
              )}
            </div>

            <div>
              <p className="text-xs font-extrabold flex items-center gap-1.5 mb-2">
                <History className="w-3.5 h-3.5" />
                {tLang('Riwayat Pembayaran Cicilan', 'Installment Payment History')}
              </p>
              <HistoryTimeline entries={activePreviewInstallment.history} hideAmounts={hideAmounts} />
            </div>

            <div className="flex items-center gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={async () => {
                  const res = await generateInstallmentPng(activePreviewInstallment, lang);
                  setPngPreview(res);
                }}
                className="px-4 py-2.5 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                {tLang('Bagikan PNG', 'Share PNG')}
              </button>
              {activePreviewInstallment.paidMonths < activePreviewInstallment.tenorMonths && (
                <button
                  type="button"
                  onClick={() => onPayInstallment(activePreviewInstallment.id)}
                  className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 text-white text-xs font-bold whitespace-nowrap"
                >
                  {tLang(
                    `Bayar Cicilan ke-${activePreviewInstallment.paidMonths + 1}`,
                    `Pay Term #${activePreviewInstallment.paidMonths + 1}`
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = activePreviewInstallment;
                  setPreviewInstallment(null);
                  onEditInstallment(target);
                }}
                className="px-4 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal: Split Bill */}
      {activePreviewSplit && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPreviewSplit(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold truncate">{tLang('Pratinjau Split Bill', 'Split Bill Preview')}</h3>
              <button
                type="button"
                onClick={() => setPreviewSplit(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <VisualCardSurface
              item={{
                id: activePreviewSplit.id,
                colorTheme: activePreviewSplit.colorTheme,
                topLeftTitle: activePreviewSplit.title,
                topLeftSubtitle: `${activePreviewSplit.merchant} · ${formatFullDateID(activePreviewSplit.dateISO)}`,
                mainLabel: tLang('Total Tagihan', 'Total Bill'),
                mainValue: mask(`Rp ${formatNumberID(activePreviewSplit.totalAmount)}`),
                bottomLeftText: `${tLang('Porsi saya', 'My share')} ${mask(`Rp ${formatNumberID(activePreviewSplit.myShare)}`)}`,
                bottomRightText: activePreviewSplit.cardName,
              }}
            />

            <div className="space-y-2">
              <p className="text-xs font-extrabold">
                {tLang('Daftar Peserta Patungan (Ketuk untuk ubah status)', 'Participants (Tap to toggle paid)')}
              </p>
              {activePreviewSplit.participants.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onToggleSplitParticipant(activePreviewSplit.id, p.id)}
                  className="w-full flex items-center justify-between gap-2 p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        p.isPaid
                          ? 'bg-emerald-600 text-white'
                          : 'border-2 border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {p.isPaid && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{p.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {p.isPaid
                          ? `${tLang('Lunas', 'Paid')}${p.paidDateISO ? ` · ${formatShortDateID(p.paidDateISO)}` : ''}`
                          : tLang('Belum transfer', 'Pending')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold tabular-nums shrink-0">
                    {mask(`Rp ${formatNumberID(p.amount)}`)}
                  </span>
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-extrabold flex items-center gap-1.5 mb-2">
                <History className="w-3.5 h-3.5" />
                {tLang('Riwayat Split Bill', 'Split Bill History')}
              </p>
              <HistoryTimeline entries={activePreviewSplit.history} hideAmounts={hideAmounts} />
            </div>

            <div className="flex items-center gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={async () => {
                  const res = await generateSplitBillPng(activePreviewSplit, lang);
                  setPngPreview(res);
                }}
                className="px-4 py-2.5 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                {tLang('Bagikan PNG', 'Share PNG')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = activePreviewSplit;
                  setPreviewSplit(null);
                  onEditSplitBill(target);
                }}
                className="flex-1 py-2.5 px-4 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                {tLang('Edit Split Bill', 'Edit Split Bill')}
              </button>
              <button
                type="button"
                onClick={() => setPreviewSplit(null)}
                className="px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold whitespace-nowrap"
              >
                {tLang('Tutup', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal: Utang & Piutang */}
      {activePreviewDr && (() => {
        const remainingDr = Math.max(0, activePreviewDr.totalAmount - activePreviewDr.paidAmount);
        const pctDr = activePreviewDr.totalAmount > 0
          ? Math.min(100, Math.round((activePreviewDr.paidAmount / activePreviewDr.totalAmount) * 100))
          : 0;
        const paidStepCount = (activePreviewDr.history || []).filter((h) => h.kind === 'in' || h.kind === 'out').length;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPreviewDr(null)}
          >
            <div
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold truncate">
                  {tLang(
                    `Pratinjau ${activePreviewDr.kind === 'debt' ? 'Utang' : 'Piutang'}`,
                    `${activePreviewDr.kind === 'debt' ? 'Debt' : 'Receivable'} Preview`
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewDr(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <VisualCardSurface
                item={{
                  id: activePreviewDr.id,
                  colorTheme: activePreviewDr.colorTheme,
                  topLeftTitle: activePreviewDr.personOrEntity,
                  topLeftSubtitle: `${activePreviewDr.title} · ${tLang('Mulai', 'Started')} ${formatShortDateID(activePreviewDr.dateISO)}`,
                  topRightBadge:
                    paidStepCount > 0
                      ? tLang(`Angsuran ke-${paidStepCount}`, `Payment #${paidStepCount}`)
                      : activePreviewDr.kind === 'debt'
                      ? tLang('Utang Saya', 'My Debt')
                      : tLang('Piutang', 'Receivable'),
                  mainLabel: activePreviewDr.kind === 'debt' ? tLang('Sisa Utang', 'Remaining Debt') : tLang('Sisa Piutang', 'Remaining Due'),
                  mainValue: mask(`Rp ${formatNumberID(remainingDr)}`),
                  bottomLeftText: `${tLang('Terbayar', 'Paid')} ${mask(`Rp ${formatNumberID(activePreviewDr.paidAmount)}`)} (${pctDr}%)`,
                  bottomRightText: `${tLang('Tempo', 'Due')} ${formatShortDateID(activePreviewDr.dueDateISO)}`,
                }}
              />

              {/* Clear Breakdown matching Share PNG */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900 p-2.5 min-w-0">
                  <p className="text-[10px] font-semibold text-zinc-500 truncate">{tLang('Total Awal', 'Initial Total')}</p>
                  <p className="text-xs font-extrabold tabular-nums mt-0.5 truncate">
                    {mask(`Rp ${formatNumberID(activePreviewDr.totalAmount)}`)}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 p-2.5 min-w-0">
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                    {tLang(`Angsuran ke-${paidStepCount || 0}`, `Paid (${paidStepCount})`)}
                  </p>
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5 truncate">
                    {mask(`Rp ${formatNumberID(activePreviewDr.paidAmount)}`)}
                  </p>
                </div>
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-2.5 min-w-0">
                  <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-400 truncate">
                    {activePreviewDr.kind === 'debt' ? tLang('Sisa Utang', 'Remaining') : tLang('Sisa Piutang', 'Remaining')}
                  </p>
                  <p className="text-xs font-extrabold text-rose-700 dark:text-rose-300 tabular-nums mt-0.5 truncate">
                    {mask(`Rp ${formatNumberID(remainingDr)}`)}
                  </p>
                </div>
              </div>

              {activePreviewDr.totalAmount > activePreviewDr.paidAmount && (
                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 space-y-2.5">
                  <label className="block text-xs font-bold">
                    {tLang(
                      `Catat ${activePreviewDr.kind === 'debt' ? 'Pembayaran Utang' : 'Pelunasan Piutang'}`,
                      `Record ${activePreviewDr.kind === 'debt' ? 'Debt Payment' : 'Receivable Payment'}`
                    )}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={partialPayAmount}
                      onChange={(e) => setPartialPayAmount(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Math.max(0, Number(partialPayAmount) || 0);
                        if (amt > 0) {
                          onPayDebtReceivable(activePreviewDr.id, amt);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      {tLang('Simpan Bayar', 'Save Payment')}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="break-words">
                  {tLang('Jatuh tempo:', 'Due date:')} {formatFullDateID(activePreviewDr.dueDateISO)}
                  {activePreviewDr.notes ? ` · ${activePreviewDr.notes}` : ''}
                </span>
              </div>

              <div>
                <p className="text-xs font-extrabold flex items-center gap-1.5 mb-2">
                  <History className="w-3.5 h-3.5" />
                  {tLang('Riwayat Pembayaran', 'Payment History')}
                </p>
                <HistoryTimeline entries={activePreviewDr.history} hideAmounts={hideAmounts} />
              </div>

              <div className="flex items-center gap-2 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await generateDebtReceivablePng(activePreviewDr, lang);
                    setPngPreview(res);
                  }}
                  className="px-4 py-2.5 rounded-full bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {tLang('Bagikan PNG', 'Share PNG')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = activePreviewDr;
                    setPreviewDr(null);
                    onEditDebtReceivable(target);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {tLang('Edit Catatan', 'Edit Record')}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDr(null)}
                  className="px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold whitespace-nowrap"
                >
                  {tLang('Tutup', 'Close')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
    </div>
  );
};
