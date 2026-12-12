import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  CreditCard,
  Eye,
  EyeOff,
  History,
  MoreHorizontal,
  Pencil,
  Percent,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { CardAccount, CardType, TransactionItem } from '../types/finance';
import { formatCurrencyAmount, formatFullDateID, formatNumberID, formatShortDateID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { generateCardSummaryPng, type GeneratedPngResult } from '../utils/sharePng';
import { BankProviderLogo, CARD_COLOR_PRESETS } from './BrandIcons';
import { PngShareModal } from './PngShareModal';
import { StackedCardDeck, VisualCardSurface, type StackedDeckItem } from './StackedCardDeck';

interface WalletViewProps {
  cards: CardAccount[];
  transactions: TransactionItem[];
  hideAmounts: boolean;
  onToggleHide: () => void;
  onAddCard: () => void;
  onEditCard: (card: CardAccount) => void;
  onDeleteCard: (cardId: string) => void;
  onTransfer: (fromCardId: string, toCardId: string, amount: number, note: string) => void;
  onSelectTransaction: (tx: TransactionItem) => void;
  onAddTransactionForCard: (cardName: string) => void;
  onOpenPayLater?: () => void;
}

export const WalletView: React.FC<WalletViewProps> = ({
  cards,
  transactions,
  hideAmounts,
  onToggleHide,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onTransfer,
  onSelectTransaction,
  onAddTransactionForCard,
  onOpenPayLater,
}) => {
  const { lang, tx } = useLanguage();
  const [filterType, setFilterType] = useState<'all' | CardType>('all');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showCardMenu, setShowCardMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [transferModal, setTransferModal] = useState(false);
  const [exchangeModal, setExchangeModal] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const handleShareCard = async (card: CardAccount) => {
    const res = await generateCardSummaryPng(card, lang);
    setPngPreview(res);
  };

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || null,
    [cards, selectedCardId]
  );

  const stats = useMemo(() => {
    const paylaterCards = cards.filter((c) => c.type === 'paylater');
    const debitCards = cards.filter((c) => c.type === 'debit');
    const otherCards = cards.filter((c) => c.type === 'other');

    const paylaterRemaining = paylaterCards.reduce((s, c) => s + c.balance, 0);
    const paylaterLimit = paylaterCards.reduce((s, c) => s + c.limitAmount, 0);
    const paylaterUsed = paylaterCards.reduce((s, c) => s + c.usedThisMonth, 0);
    const paylaterPct = paylaterLimit > 0 ? Math.round((paylaterUsed / paylaterLimit) * 100) : 0;

    const debitTotal = debitCards.reduce((s, c) => s + c.balance, 0);
    const otherTotal = otherCards.reduce((s, c) => s + c.balance, 0);

    const visibleCards = filterType === 'all' ? cards : cards.filter((c) => c.type === filterType);
    const totalShown = visibleCards.reduce((s, c) => s + c.balance, 0);

    return {
      paylaterCards,
      debitCards,
      otherCards,
      paylaterRemaining,
      paylaterPct,
      debitTotal,
      otherTotal,
      visibleCards,
      totalShown,
    };
  }, [cards, filterType]);

  // Card Detail / Preview View
  if (selectedCard) {
    const preset = CARD_COLOR_PRESETS[selectedCard.themeVariant] || CARD_COLOR_PRESETS['bca-black'];
    const cardTx = transactions.filter(
      (t) =>
        (t.cardId === selectedCard.id ||
          t.cardName.toLowerCase() === selectedCard.name.toLowerCase()) &&
        (!searchQuery ||
          t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.category.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const interestEst = Math.round((selectedCard.balance * (selectedCard.interestRate ?? 0)) / 100 / 12);
    const taxEst = Math.round((interestEst * (selectedCard.taxRate ?? 20)) / 100);
    const feeEst = selectedCard.monthlyFee ?? 0;
    const netInterest = interestEst - taxEst - feeEst;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCardId(null);
              setShowCardMenu(false);
              setShowSearch(false);
              setSearchQuery('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold shadow-xs"
          >
            <ChevronLeft className="w-4 h-4" />
            Semua Kartu
          </button>

          <div className="flex items-center gap-1.5 relative shrink-0">
            <button
              type="button"
              onClick={() => void handleShareCard(selectedCard)}
              aria-label={tx('Bagikan PNG Kartu', 'Share Card PNG')}
              className="w-9 h-9 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSearch((v) => !v)}
              aria-label={tx('Cari transaksi kartu', 'Search card transactions')}
              className="w-9 h-9 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowCardMenu((v) => !v)}
              aria-label={tx('Menu kartu', 'Card menu')}
              className="w-9 h-9 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showCardMenu && (
              <div className="absolute right-0 top-11 z-30 w-48 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowCardMenu(false);
                    onEditCard(selectedCard);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Kartu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedCard.id;
                    setShowCardMenu(false);
                    setSelectedCardId(null);
                    onDeleteCard(id);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-rose-600 flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Kartu
                </button>
              </div>
            )}
          </div>
        </div>

        {showSearch && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari transaksi di kartu ini..."
            className="w-full rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3 text-sm outline-none"
          />
        )}

        {/* Real-Ratio Card Preview */}
        <div className="max-w-[420px] mx-auto">
          <VisualCardSurface
            item={{
              id: selectedCard.id,
              colorTheme: selectedCard.themeVariant,
              topLeftIcon: <BankProviderLogo name={selectedCard.name} bank={selectedCard.bank} size="sm" />,
              topLeftTitle: selectedCard.name,
              topLeftSubtitle: `${selectedCard.bank} · ${
                selectedCard.type === 'paylater'
                  ? 'PayLater Digital'
                  : selectedCard.type === 'debit'
                  ? 'Kartu Debit'
                  : 'Dompet Lainnya'
              }`,
              topRightBadge: selectedCard.dueDay ? `Tempo Tgl ${selectedCard.dueDay}` : preset.label,
              mainLabel: selectedCard.type === 'paylater' ? 'Sisa Limit Tersedia' : 'Saldo Saat Ini',
              mainValue: mask(formatCurrencyAmount(selectedCard.balance, selectedCard.currency)),
              bottomLeftText:
                selectedCard.limitAmount > 0
                  ? `Limit ${mask(`Rp ${formatNumberID(selectedCard.limitAmount)}`)}`
                  : `Aktif ${selectedCard.openedDateISO ? formatShortDateID(selectedCard.openedDateISO) : '-'}`,
              bottomRightText: selectedCard.currency,
            }}
            isSelected
          />
        </div>

        {/* Balance & Monthly Summary */}
        <div className="kasku-card p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {selectedCard.type === 'paylater' ? 'Sisa Limit Tersedia' : 'Saldo Kartu'}
              </p>
              <p className="text-3xl font-extrabold text-zinc-900 dark:text-white tabular-nums mt-1">
                {mask(formatCurrencyAmount(selectedCard.balance, selectedCard.currency))}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEditCard(selectedCard)}
              className="px-3.5 py-2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold flex items-center gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
          </div>

          <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-zinc-900 dark:bg-white rounded-full"
              style={{
                width: `${
                  selectedCard.limitAmount > 0
                    ? Math.min(100, Math.round((selectedCard.usedThisMonth / selectedCard.limitAmount) * 100))
                    : 32
                }%`,
              }}
            />
          </div>

          <div className="space-y-2 text-sm pt-1">
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Saldo awal bulan</span>
              <span className="font-bold tabular-nums">{mask(formatNumberID(selectedCard.startOfMonthBalance))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Uang masuk</span>
              <span className="font-bold tabular-nums">{mask(formatNumberID(selectedCard.moneyIn))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Terpakai bulan ini</span>
              <span className="font-bold tabular-nums">{mask(formatNumberID(selectedCard.usedThisMonth))}</span>
            </div>
            {selectedCard.openedDateISO && (
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Tanggal buka / aktif</span>
                <span className="font-semibold">{formatFullDateID(selectedCard.openedDateISO)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Interest & Fees Card */}
        {(selectedCard.interestRate !== undefined || selectedCard.monthlyFee !== undefined) && (
          <div className="kasku-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">Bunga & biaya</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Estimasi siklus bulanan</p>
                </div>
              </div>
              <span className={`text-sm font-bold tabular-nums ${netInterest >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {netInterest >= 0 ? `+${formatNumberID(netInterest)}` : formatNumberID(netInterest)}
              </span>
            </div>
            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Bunga {(selectedCard.interestRate ?? 0).toFixed(2)}%</span>
                <span className="font-semibold text-blue-600 tabular-nums">+{formatNumberID(interestEst)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Pajak {selectedCard.taxRate ?? 20}%</span>
                <span className="font-semibold tabular-nums">-{formatNumberID(taxEst)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">Biaya admin bulanan</span>
                <span className="font-semibold tabular-nums">{feeEst > 0 ? `-${formatNumberID(feeEst)}` : '0'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Card Internal History & Linked Transactions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-sm font-bold flex items-center gap-1.5">
              <History className="w-4 h-4" />
              Riwayat Aktivitas Kartu
            </h4>
            <span className="text-xs text-zinc-500 tabular-nums">
              {cardTx.length + (selectedCard.history?.length || 0)} catatan
            </span>
          </div>

          {selectedCard.history && selectedCard.history.length > 0 && (
            <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
              {selectedCard.history.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{h.title}</p>
                    <p className="text-xs text-zinc-500">
                      {formatShortDateID(h.dateISO)}
                      {h.note ? ` · ${h.note}` : ''}
                    </p>
                  </div>
                  <span className={`text-sm font-bold tabular-nums shrink-0 ${h.kind === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {h.kind === 'in' ? '+' : '-'}
                    {mask(formatNumberID(h.amount))}
                  </span>
                </div>
              ))}
            </div>
          )}

          {cardTx.length === 0 && (!selectedCard.history || selectedCard.history.length === 0) ? (
            <div className="kasku-card p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Belum ada transaksi tercatat untuk kartu ini.
            </div>
          ) : cardTx.length > 0 ? (
            <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
              {cardTx.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BankProviderLogo name={selectedCard.name} bank={selectedCard.bank} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{tx.title}</p>
                      <p className="text-xs text-zinc-500">
                        {formatShortDateID(tx.dateISO)} · {tx.category}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {mask(formatNumberID(tx.amount))}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Bottom Card Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          <button
            type="button"
            onClick={() => void handleShareCard(selectedCard)}
            className="h-11 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            {tx('Bagikan PNG', 'Share PNG')}
          </button>
          <button
            type="button"
            onClick={() => setExchangeModal(true)}
            className="h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" />
            {tx('Kurs', 'Rates')}
          </button>
          <button
            type="button"
            onClick={() => {
              const other = cards.find((c) => c.id !== selectedCard.id);
              setTransferTargetId(other?.id || '');
              setTransferAmount('');
              setTransferModal(true);
            }}
            className="h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <Send className="w-4 h-4 shrink-0" />
            Transfer
          </button>
          <button
            type="button"
            onClick={() => onAddTransactionForCard(selectedCard.name)}
            className="h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {tx('Catat', 'Log')}
          </button>
        </div>

        {/* Transfer Modal */}
        {transferModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="kasku-card w-full max-w-sm p-6 space-y-4">
              <h3 className="text-lg font-bold">Transfer dari {selectedCard.name}</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-500">Tujuan</label>
                  <select
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-3 py-2.5 text-sm"
                  >
                    {cards
                      .filter((c) => c.id !== selectedCard.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-500">Nominal (Rp)</label>
                  <input
                    type="number"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="500000"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferModal(false)}
                  className="flex-1 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const amt = Number(transferAmount);
                    if (amt > 0 && transferTargetId) {
                      onTransfer(
                        selectedCard.id,
                        transferTargetId,
                        amt,
                        `Transfer ke ${cards.find((c) => c.id === transferTargetId)?.name || 'Kartu'}`
                      );
                      setTransferModal(false);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold"
                >
                  Kirim
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Exchange Quick Info Modal */}
        {exchangeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="kasku-card w-full max-w-sm p-6 space-y-4">
              <h3 className="text-lg font-bold">Estimasi Kurs Saldo</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Konversi estimasi saldo {selectedCard.name} ke mata uang dunia:
              </p>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between py-2 border-b border-zinc-100 dark:border-zinc-800">
                  <span>USD (Dolar AS)</span>
                  <span className="font-bold tabular-nums">$ {(selectedCard.balance / 16200).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-zinc-100 dark:border-zinc-800">
                  <span>SGD (Dolar Singapura)</span>
                  <span className="font-bold tabular-nums">S$ {(selectedCard.balance / 12100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>JPY (Yen Jepang)</span>
                  <span className="font-bold tabular-nums">¥ {formatNumberID(Math.round(selectedCard.balance / 106))}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExchangeModal(false)}
                className="w-full py-2.5 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold"
              >
                {tx('Tutup', 'Close')}
              </button>
            </div>
          </div>
        )}

        <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-header controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative inline-flex items-center min-w-0">
          <select
            aria-label={tx('Filter tipe kartu', 'Filter card type')}
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as typeof filterType)}
            className="appearance-none bg-transparent text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white pr-6 py-1 cursor-pointer outline-none max-w-full"
          >
            <option value="all">{tx('Semua Kartu', 'All Cards')}</option>
            <option value="paylater">{tx('Kartu PayLater', 'PayLater Cards')}</option>
            <option value="debit">{tx('Kartu Debit', 'Debit Cards')}</option>
            <option value="other">{tx('Lainnya', 'Other')}</option>
          </select>
          <ChevronDown className="w-5 h-5 text-zinc-600 dark:text-zinc-400 pointer-events-none absolute right-0" />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onOpenPayLater && (
            <button
              type="button"
              onClick={onOpenPayLater}
              className="px-3 py-2 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {tx('Pusat PayLater', 'PayLater Hub')}
            </button>
          )}
          <button
            type="button"
            onClick={onAddCard}
            className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {tx('Tambah Kartu', 'Add Card')}
          </button>
        </div>
      </div>

      {/* Remaining Summary Card */}
      <div className="kasku-card p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {filterType === 'paylater' ? 'Sisa Limit PayLater' : 'Total Saldo & Sisa Limit'}
            </p>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white tabular-nums mt-1">
              {mask(formatNumberID(stats.totalShown))}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleHide}
            aria-label={hideAmounts ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
          >
            {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 pt-1">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-600 shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">PayLater Digital</p>
                <p className="text-xs text-zinc-500">{stats.paylaterCards.length} {tx('akun', 'accounts')}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold tabular-nums">{mask(formatNumberID(stats.paylaterRemaining))}</p>
              <p className="text-xs text-zinc-500 tabular-nums">{tx('tersisa', 'left')} · {stats.paylaterPct}%</p>
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 flex items-center justify-center text-sky-600 shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">Debit</p>
                <p className="text-xs text-zinc-500">{stats.debitCards.length} {tx('kartu', 'cards')}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold tabular-nums">{mask(formatNumberID(stats.debitTotal))}</p>
              <p className="text-xs text-zinc-500">{tx('saldo', 'balance')}</p>
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{tx('Lainnya', 'Other')}</p>
                <p className="text-xs text-zinc-500 truncate">{tx('Tunai, E-Money & cadangan', 'Cash, E-Money & reserves')}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold tabular-nums">{mask(formatNumberID(stats.otherTotal))}</p>
              <p className="text-xs text-zinc-500">{tx('tersisa', 'left')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Physical-Ratio Interactive Card Stacks by Group */}
      {stats.visibleCards.length === 0 ? (
        <div className="kasku-card p-10 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Belum ada kartu di kategori ini.
          </p>
          <button
            type="button"
            onClick={onAddCard}
            className="px-5 py-2.5 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold"
          >
            + Tambah Kartu Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {(['paylater', 'debit', 'other'] as CardType[]).map((groupType) => {
            const groupCards = stats.visibleCards.filter((c) => c.type === groupType);
            if (groupCards.length === 0) return null;
            const groupTitle =
              groupType === 'paylater'
                ? 'Kartu PayLater Digital'
                : groupType === 'debit'
                ? 'Kartu Debit Bank'
                : 'Lainnya & Tunai';

            const deckItems: StackedDeckItem[] = groupCards.map((card) => ({
              id: card.id,
              colorTheme: card.themeVariant,
              topLeftIcon: <BankProviderLogo name={card.name} bank={card.bank} size="sm" />,
              topLeftTitle: card.name,
              topLeftSubtitle: `${card.bank}${card.dueDay ? ` · Tempo tgl ${card.dueDay}` : ''}`,
              topRightBadge:
                card.type === 'paylater'
                  ? 'PayLater'
                  : card.type === 'debit'
                  ? 'Debit'
                  : 'Lainnya',
              mainLabel: card.type === 'paylater' ? 'Sisa Limit' : 'Saldo Tersedia',
              mainValue: mask(formatCurrencyAmount(card.balance, card.currency)),
              bottomLeftText:
                card.limitAmount > 0
                  ? `Limit ${mask(`Rp ${formatNumberID(card.limitAmount)}`)}`
                  : 'Siap digunakan',
              bottomRightText:
                card.history && card.history.length > 0
                  ? `${card.history.length} riwayat`
                  : 'Ketuk untuk detail',
            }));

            return (
              <div key={groupType} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">{groupTitle}</h3>
                  <span className="text-xs font-medium text-zinc-500 tabular-nums">
                    {groupCards.length} kartu
                  </span>
                </div>

                <StackedCardDeck
                  items={deckItems}
                  onPreview={(id) => setSelectedCardId(id)}
                  onEdit={(id) => {
                    const card = cards.find((c) => c.id === id);
                    if (card) onEditCard(card);
                  }}
                  onHistory={(id) => setSelectedCardId(id)}
                  onDelete={onDeleteCard}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
