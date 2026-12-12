import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  History,
  Pencil,
  Plus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { CardColorTheme, GoalItem } from '../types/finance';
import { formatFullDateID, formatNumberID, formatShortDateID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { generateGoalPng, type GeneratedPngResult } from '../utils/sharePng';
import { GoalBadgeIcon } from './BrandIcons';
import { PngShareModal } from './PngShareModal';
import { StackedCardDeck, VisualCardSurface, type StackedDeckItem } from './StackedCardDeck';

interface GoalsViewProps {
  goals: GoalItem[];
  hideAmounts: boolean;
  onToggleHide: () => void;
  onAddGoal: () => void;
  onEditGoal: (goal: GoalItem) => void;
  onContributeGoal: (goalId: string, addAmount: number, kind?: 'in' | 'out') => void;
  onDeleteGoal: (goalId: string) => void;
}

const GOAL_TO_CARD_COLOR: Record<GoalItem['colorTheme'], CardColorTheme> = {
  emerald: 'emerald-luxe',
  rose: 'rose-quartz',
  amber: 'dbs-fresh',
  violet: 'violet-dusk',
  sky: 'krom-blue',
  obsidian: 'bca-black',
  teal: 'gopay-teal',
};

export const GoalsView: React.FC<GoalsViewProps> = ({
  goals,
  hideAmounts,
  onToggleHide,
  onAddGoal,
  onEditGoal,
  onContributeGoal,
  onDeleteGoal,
}) => {
  const { lang, tx } = useLanguage();
  const [kindFilter, setKindFilter] = useState<'all' | 'pocket' | 'goal'>('all');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('500000');
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const handleShareGoal = async (goal: GoalItem) => {
    const res = await generateGoalPng(goal, lang);
    setPngPreview(res);
  };

  const filteredGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (kindFilter === 'all') return true;
        return (g.kind || 'goal') === kindFilter;
      }),
    [goals, kindFilter]
  );

  const stats = useMemo(() => {
    const saved = filteredGoals.reduce((s, g) => s + g.savedAmount, 0);
    const target = filteredGoals.reduce((s, g) => s + g.targetAmount, 0);
    const stillNeeded = Math.max(0, target - saved);
    const addedInMonth = filteredGoals.reduce((s, g) => s + g.addedThisMonth, 0);
    const pct = target > 0 ? Math.round((saved / target) * 100) : 0;
    return { saved, target, stillNeeded, addedInMonth, pct };
  }, [filteredGoals]);

  const selectedGoal = useMemo(
    () => goals.find((g) => g.id === selectedGoalId) || null,
    [goals, selectedGoalId]
  );

  const deckItems: StackedDeckItem[] = filteredGoals.map((g) => {
    const pct = Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100);
    return {
      id: g.id,
      colorTheme: GOAL_TO_CARD_COLOR[g.colorTheme] || 'emerald-luxe',
      topLeftIcon: (
        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <GoalBadgeIcon name={g.name} kind={g.kind} />
        </div>
      ),
      topLeftTitle: g.name,
      topLeftSubtitle: `${g.kind === 'pocket' ? 'Kantung' : 'Goal'} · ${g.subtitle}`,
      topRightBadge: `${pct}%`,
      mainLabel: 'Terkumpul Saat Ini',
      mainValue: mask(`Rp ${formatNumberID(g.savedAmount)}`),
      bottomLeftText: `Target ${mask(`Rp ${formatNumberID(g.targetAmount)}`)}`,
      bottomRightText: g.targetDateLabel,
      cardChip: false,
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
          {(
            [
              { id: 'all', label: `Semua (${goals.length})` },
              { id: 'pocket', label: 'Kantung' },
              { id: 'goal', label: 'Goals' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setKindFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
                kindFilter === f.id
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onAddGoal}
          className="px-3.5 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          {tx('Tambah Kantung / Goal', 'Add Pocket / Goal')}
        </button>
      </div>

      {/* Saved Summary Card */}
      <div className="kasku-card p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-500">Total Tersimpan di Kantung & Goals</p>
            <div className="flex items-center gap-2.5 mt-1">
              <p className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                {mask(formatNumberID(stats.saved))}
              </p>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {stats.pct}% tercapai
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleHide}
            className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
          >
            {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>

        <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-500">Total target</span>
            <span className="font-bold tabular-nums">{mask(formatNumberID(stats.target))}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Masih dibutuhkan</span>
            <span className="font-bold tabular-nums">{mask(formatNumberID(stats.stillNeeded))}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Ditambahkan di Des</span>
            <span className="font-bold text-emerald-600 tabular-nums">
              +{mask(formatNumberID(stats.addedInMonth))}
            </span>
          </div>
        </div>
      </div>

      {/* Stacked Kantung & Goals Cards */}
      <StackedCardDeck
        items={deckItems}
        emptyText="Belum ada kantung atau target dana."
        onPreview={(id) => setSelectedGoalId(id)}
        onEdit={(id) => {
          const g = goals.find((x) => x.id === id);
          if (g) onEditGoal(g);
        }}
        onHistory={(id) => setSelectedGoalId(id)}
        primaryActionLabel={() => 'Setor'}
        onPrimaryAction={(id) => setSelectedGoalId(id)}
        onDelete={onDeleteGoal}
      />

      {/* Preview, Deposit/Withdraw, Edit & History Sheet */}
      {selectedGoal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setSelectedGoalId(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedGoalId(null)}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold truncate">
                {tx('Pratinjau', 'Preview')} {selectedGoal.kind === 'pocket' ? tx('Kantung', 'Pocket') : 'Goal'}
              </h3>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleShareGoal(selectedGoal)}
                  aria-label={tx('Bagikan PNG', 'Share PNG')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedGoal;
                    setSelectedGoalId(null);
                    onEditGoal(target);
                  }}
                  aria-label={tx('Edit detail', 'Edit detail')}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>

            <VisualCardSurface
              item={{
                id: selectedGoal.id,
                colorTheme: GOAL_TO_CARD_COLOR[selectedGoal.colorTheme] || 'emerald-luxe',
                topLeftIcon: (
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                    <GoalBadgeIcon name={selectedGoal.name} kind={selectedGoal.kind} />
                  </div>
                ),
                topLeftTitle: selectedGoal.name,
                topLeftSubtitle: selectedGoal.subtitle,
                topRightBadge: `${Math.round(
                  (selectedGoal.savedAmount / Math.max(1, selectedGoal.targetAmount)) * 100
                )}%`,
                mainLabel: 'Saldo Tersimpan',
                mainValue: mask(`Rp ${formatNumberID(selectedGoal.savedAmount)}`),
                bottomLeftText: `Target Rp ${formatNumberID(selectedGoal.targetAmount)}`,
                bottomRightText: selectedGoal.targetDateISO
                  ? formatFullDateID(selectedGoal.targetDateISO)
                  : selectedGoal.targetDateLabel,
                cardChip: false,
              }}
              isSelected
            />

            <div className="rounded-3xl bg-white dark:bg-zinc-800 p-4 space-y-3">
              <label className="text-xs font-bold text-zinc-500">Nominal Setoran / Penarikan (Rp)</label>
              <input
                type="number"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-700 px-4 py-3 text-base font-bold tabular-nums outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const amt = Number(amountInput);
                    if (amt > 0) {
                      onContributeGoal(selectedGoal.id, amt, 'in');
                    }
                  }}
                  className="h-11 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold"
                >
                  + Setor Dana
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const amt = Number(amountInput);
                    if (amt > 0) {
                      onContributeGoal(selectedGoal.id, amt, 'out');
                    }
                  }}
                  className="h-11 rounded-full bg-zinc-100 dark:bg-zinc-700 text-xs font-bold"
                >
                  - Tarik Dana
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Riwayat Kantung & Target
              </p>
              {selectedGoal.history && selectedGoal.history.length > 0 ? (
                <div className="space-y-1.5">
                  {selectedGoal.history.map((h) => (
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
                      <span
                        className={`font-extrabold tabular-nums shrink-0 ${
                          h.kind === 'in' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {h.kind === 'in' ? '+' : '-'}Rp {formatNumberID(h.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white dark:bg-zinc-800 text-xs text-zinc-500 text-center">
                  {tx('Belum ada riwayat transaksi di kantung ini.', 'No transaction history in this pocket yet.')}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShareGoal(selectedGoal)}
                className="flex-1 min-w-[125px] h-11 px-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                {tx('Bagikan PNG', 'Share PNG')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedGoal;
                  setSelectedGoalId(null);
                  onEditGoal(target);
                }}
                className="flex-1 min-w-[100px] h-11 px-3 rounded-full bg-white dark:bg-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                {tx('Edit Detail', 'Edit Detail')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteGoal(selectedGoal.id);
                  setSelectedGoalId(null);
                }}
                className="px-4 h-11 rounded-full bg-white dark:bg-zinc-800 text-rose-600 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {tx('Hapus', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
    </div>
  );
};
