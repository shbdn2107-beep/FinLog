import React, { useMemo, useState } from 'react';
import {
  Car,
  ChevronRight,
  HeartPulse,
  Home,
  Monitor,
  Pencil,
  Plane,
  Plus,
  Repeat,
  ShoppingBag,
  Utensils,
  Wifi,
  Baby,
  X,
  Check,
  Copy,
} from 'lucide-react';
import type { BudgetCategoryItem, TransactionItem } from '../types/finance';
import { formatCompactID, formatNumberID } from '../utils/format';
import { useLanguage } from '../utils/i18n';

interface BudgetViewProps {
  budgets: BudgetCategoryItem[];
  transactions: TransactionItem[];
  totalBudget: number;
  repeatBudgetMonthly: boolean;
  hideAmounts: boolean;
  onUpdateBudgetCategory: (updated: BudgetCategoryItem) => void;
  onUpdateAllBudgets: (total: number, repeatMonthly: boolean, updatedList: BudgetCategoryItem[]) => void;
  onAddExpenseForCategory: (category: string) => void;
}

function getCategoryGlyph(category: string, color: string) {
  const cls = 'w-4 h-4';
  switch (category) {
    case 'Rumah Tangga':
      return <Home className={cls} style={{ color }} />;
    case 'Fesyen':
      return <ShoppingBag className={cls} style={{ color }} />;
    case 'Makanan':
      return <Utensils className={cls} style={{ color }} />;
    case 'Teknologi':
      return <Monitor className={cls} style={{ color }} />;
    case 'Transportasi':
      return <Car className={cls} style={{ color }} />;
    case 'Anak':
      return <Baby className={cls} style={{ color }} />;
    case 'Internet':
      return <Wifi className={cls} style={{ color }} />;
    case 'Kesehatan':
      return <HeartPulse className={cls} style={{ color }} />;
    case 'Langganan':
      return <Repeat className={cls} style={{ color }} />;
    case 'Perjalanan':
      return <Plane className={cls} style={{ color }} />;
    default:
      return <Utensils className={cls} style={{ color }} />;
  }
}

function CircularRing({ pct, color, icon }: { pct: number; color: string; icon: React.ReactNode }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const dash = (clamped / 100) * c;
  const ringColor = clamped > 80 ? '#dc2626' : clamped > 45 ? '#d97706' : color;

  return (
    <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
      <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          className="text-zinc-200 dark:text-zinc-800"
          strokeWidth="3.5"
        />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{icon}</div>
    </div>
  );
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  budgets,
  transactions,
  totalBudget,
  repeatBudgetMonthly,
  hideAmounts,
  onUpdateBudgetCategory,
  onUpdateAllBudgets,
  onAddExpenseForCategory,
}) => {
  const { tx } = useLanguage();
  const [subTab, setSubTab] = useState<'budget' | 'stats'>('budget');
  const [selectedBudgetId, setSelectedBudgetId] = useState<string | null>(null);
  const [editingCatModal, setEditingCatModal] = useState<BudgetCategoryItem | null>(null);
  const [setBudgetModal, setSetBudgetModal] = useState(false);

  // Local draft states for Set Budget Modal
  const [draftTotal, setDraftTotal] = useState(totalBudget);
  const [draftRepeat, setDraftRepeat] = useState(repeatBudgetMonthly);
  const [draftLimits, setDraftLimits] = useState<Record<string, number>>({});

  // Local draft states for Category Edit Modal
  const [catDraftLimit, setCatDraftLimit] = useState(0);
  const [catDraftSubs, setCatDraftSubs] = useState<{ name: string; icon: string; limit: number }[]>([]);

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const enrichedBudgets = useMemo(() => {
    const spentByCat: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'expense' && !tx.excludeFromSpending) {
        spentByCat[tx.category] = (spentByCat[tx.category] || 0) + tx.amount;
      }
    }

    return budgets.map((b) => {
      const realSpent = spentByCat[b.category] ?? b.spent;
      const pct = b.monthlyLimit > 0 ? Math.round((realSpent / b.monthlyLimit) * 100) : 0;
      // On day 9 of 31 (~29% of month elapsed), >65% is "Terlalu cepat", >35% is "Agak cepat"
      let paceText = 'tersisa';
      let paceColor = 'text-zinc-500 dark:text-zinc-400';
      if (pct >= 65) {
        paceText = 'Terlalu cepat';
        paceColor = 'text-rose-600 dark:text-rose-400';
      } else if (pct >= 38) {
        paceText = 'Agak cepat';
        paceColor = 'text-amber-600 dark:text-amber-400';
      }
      const left = Math.max(0, b.monthlyLimit - realSpent);
      return { ...b, realSpent, pct, left, paceText, paceColor };
    });
  }, [budgets, transactions]);

  const totalSpent = enrichedBudgets.reduce((s, b) => s + b.realSpent, 0);
  const leftToSpend = Math.max(0, totalBudget - totalSpent);
  const totalPct = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;
  const safePerDay = Math.round(leftToSpend / 22);

  const openSetBudget = () => {
    setDraftTotal(totalBudget);
    setDraftRepeat(repeatBudgetMonthly);
    const map: Record<string, number> = {};
    budgets.forEach((b) => {
      map[b.id] = b.monthlyLimit;
    });
    setDraftLimits(map);
    setSetBudgetModal(true);
  };

  const openEditCategory = (cat: BudgetCategoryItem) => {
    setCatDraftLimit(cat.monthlyLimit);
    setCatDraftSubs(cat.subcategories.map((s) => ({ ...s })));
    setEditingCatModal(cat);
  };

  const selectedBudget = enrichedBudgets.find((b) => b.id === selectedBudgetId) || null;

  // Category Detail View (matching reference screenshot 11)
  if (selectedBudget) {
    const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    const hist = [...selectedBudget.monthlyHistory];
    hist[11] = selectedBudget.realSpent;
    const maxVal = Math.max(selectedBudget.monthlyLimit * 1.25, ...hist, 1);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedBudgetId(null)}
            className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="text-center">
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {selectedBudget.category}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Des 2026</p>
          </div>
          <span className="w-10" />
        </div>

        {/* Left to spend card */}
        <div className="kasku-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Sisa anggaran
              </p>
              <div className="flex items-center gap-2.5 mt-0.5">
                <p className="text-3xl font-extrabold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(selectedBudget.left))}
                </p>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {selectedBudget.pct < 65 ? 'Sesuai jalur' : 'Perlu rem'}
                </span>
              </div>
            </div>
          </div>

          <div className="relative h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-visible">
            <div
              className="h-full rounded-full bg-emerald-700"
              style={{ width: `${Math.min(100, selectedBudget.pct)}%` }}
            />
            <div
              className="absolute -top-1 bottom-0 w-0.5 h-4 bg-zinc-900 dark:bg-white"
              style={{ left: '29%' }}
            />
          </div>

          <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{selectedBudget.pct}% terpakai</span>
            <span>22 hari tersisa</span>
          </div>

          <div className="space-y-2 text-sm pt-1 border-t border-zinc-100 dark:border-zinc-800">
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Anggaran</span>
              <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                {mask(formatNumberID(selectedBudget.monthlyLimit))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Terpakai</span>
              <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                {mask(formatNumberID(selectedBudget.realSpent))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Aman dibelanjakan</span>
              <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                {mask(formatNumberID(Math.round(selectedBudget.left / 22)))} / hari
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openEditCategory(selectedBudget)}
            className="h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <Pencil className="w-4 h-4" />
            Edit Anggaran
          </button>
          <button
            type="button"
            onClick={() => onAddExpenseForCategory(selectedBudget.category)}
            className="h-12 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-sm font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Belanja
          </button>
        </div>

        {/* Roll over toggles */}
        <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-white">
                Teruskan sisa anggaran
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Sisa {selectedBudget.category} otomatis masuk ke bulan depan.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={selectedBudget.rollOver}
              onClick={() =>
                onUpdateBudgetCategory({ ...selectedBudget, rollOver: !selectedBudget.rollOver })
              }
              className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                selectedBudget.rollOver
                  ? 'bg-purple-700 justify-end'
                  : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-white">
                Bawa kelebihan belanja
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Kelebihan pengeluaran memotong anggaran bulan depan.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={selectedBudget.carryOverspending}
              onClick={() =>
                onUpdateBudgetCategory({
                  ...selectedBudget,
                  carryOverspending: !selectedBudget.carryOverspending,
                })
              }
              className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                selectedBudget.carryOverspending
                  ? 'bg-purple-700 justify-end'
                  : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
            </button>
          </div>
        </div>

        {/* Spent per Month Bar Chart */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
              Pengeluaran per Bulan
            </h4>
            <span className="text-xs font-semibold text-zinc-500">2026</span>
          </div>
          <div className="kasku-card p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Des 2026</p>
                <p className="text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(selectedBudget.realSpent))}
                </p>
              </div>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                --- Anggaran {formatNumberID(selectedBudget.monthlyLimit)}
              </span>
            </div>

            <div className="relative h-36 flex items-end gap-2 pt-4">
              {/* Dashed budget line */}
              <div
                className="absolute left-0 right-0 border-t border-dashed border-zinc-400/70 pointer-events-none"
                style={{
                  bottom: `${Math.min(92, (selectedBudget.monthlyLimit / maxVal) * 100)}%`,
                }}
              />
              {hist.map((val, idx) => {
                const hPct = Math.max(val > 0 ? 8 : 2, (val / maxVal) * 100);
                const over = val > selectedBudget.monthlyLimit && selectedBudget.monthlyLimit > 0;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full flex flex-col justify-end h-28">
                      {over ? (
                        <div className="w-full rounded-t-md overflow-hidden flex flex-col" style={{ height: `${hPct}%` }}>
                          <div className="bg-rose-300 dark:bg-rose-500/70 flex-1" />
                          <div
                            className="bg-emerald-300 dark:bg-emerald-700"
                            style={{
                              height: `${(selectedBudget.monthlyLimit / val) * 100}%`,
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className={`w-full rounded-t-md ${
                            idx === 11
                              ? 'bg-emerald-800 dark:bg-emerald-400'
                              : val > 0
                              ? 'bg-emerald-300/90 dark:bg-emerald-700/70'
                              : 'bg-zinc-100 dark:bg-zinc-800'
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        idx === 11 ? 'text-zinc-900 dark:text-white' : 'text-zinc-400'
                      }`}
                    >
                      {months[idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Edit Category Budget Modal */}
        {editingCatModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
            <div className="w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingCatModal(null)}
                  className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
                <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                  Edit Anggaran
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateBudgetCategory({
                      ...editingCatModal,
                      monthlyLimit: Math.max(0, Number(catDraftLimit) || 0),
                      subcategories: catDraftSubs,
                    });
                    setEditingCatModal(null);
                  }}
                  className="w-10 h-10 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center"
                >
                  <Check className="w-5 h-5" />
                </button>
              </div>

              <div className="text-center space-y-1">
                <input
                  type="number"
                  value={catDraftLimit}
                  onChange={(e) => setCatDraftLimit(Number(e.target.value))}
                  className="w-full text-center text-4xl font-extrabold bg-transparent text-zinc-900 dark:text-white tabular-nums outline-none"
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {editingCatModal.category} · Des 2026
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300 px-1">
                  Subkategori
                </p>
                <div className="rounded-3xl bg-white dark:bg-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-700 overflow-hidden">
                  {catDraftSubs.map((sub, i) => (
                    <div key={sub.name} className="px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {sub.name}
                      </span>
                      <input
                        type="number"
                        value={sub.limit}
                        onChange={(e) => {
                          const next = [...catDraftSubs];
                          next[i] = { ...next[i], limit: Number(e.target.value) || 0 };
                          setCatDraftSubs(next);
                        }}
                        className="w-28 text-right rounded-lg bg-zinc-100 dark:bg-zinc-700 px-3 py-1.5 text-sm font-semibold tabular-nums outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-navigation Budget | Statistics */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-white whitespace-nowrap">
          {tx('Des 2026 · Bulanan', 'Dec 2026 · Monthly')}
        </div>

        <div className="inline-flex p-1 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setSubTab('budget')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'budget'
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {tx('Anggaran', 'Budget')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('stats')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'stats'
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {tx('Statistik', 'Stats')}
          </button>
        </div>
      </div>

      {subTab === 'stats' ? (
        <div className="space-y-4">
          <div className="kasku-card p-5 space-y-4">
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              Distribusi Pengeluaran per Kategori
            </h3>
            <div className="space-y-3">
              {enrichedBudgets
                .filter((b) => b.realSpent > 0)
                .sort((a, b) => b.realSpent - a.realSpent)
                .map((b) => {
                  const share = totalSpent > 0 ? Math.round((b.realSpent / totalSpent) * 100) : 0;
                  return (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          {b.category}
                        </span>
                        <span className="font-bold tabular-nums text-zinc-700 dark:text-zinc-300">
                          {mask(formatCompactID(b.realSpent))} · {share}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${share}%`, backgroundColor: b.color }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Left to spend summary card */}
          <div className="kasku-card p-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {tx('Sisa untuk belanja', 'Left to spend')}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 mt-1">
                <p className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(leftToSpend))}
                </p>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {totalBudget === 0 ? tx('Belum diatur', 'Not set') : tx('Sesuai jalur', 'On track')}
                </span>
              </div>
            </div>

            <div className="relative h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-visible">
              <div
                className="h-full rounded-full bg-emerald-700"
                style={{ width: `${totalPct}%` }}
              />
              <div
                className="absolute -top-1 w-0.5 h-4 bg-zinc-900 dark:bg-white"
                style={{ left: '29%' }}
              />
            </div>

            <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>{totalPct}% {tx('terpakai', 'spent')}</span>
              <span>22 {tx('hari tersisa', 'days left')}</span>
            </div>

            <div className="space-y-2 text-sm pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">{tx('Anggaran total', 'Total budget')}</span>
                <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(totalBudget))}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">{tx('Terpakai', 'Spent')}</span>
                <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(totalSpent))}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">{tx('Aman dibelanjakan', 'Safe per day')}</span>
                <span className="font-bold text-zinc-900 dark:text-white tabular-nums">
                  {mask(formatNumberID(safePerDay))} / {tx('hari', 'day')}
                </span>
              </div>
            </div>
          </div>

          {/* Categories List */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">{tx('Kategori', 'Categories')}</h3>
            <button
              type="button"
              onClick={openSetBudget}
              className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              {tx('Atur Anggaran', 'Set Budget')}
            </button>
          </div>

          {enrichedBudgets.length === 0 ? (
            <div className="kasku-card p-8 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                {tx('Belum ada kategori anggaran aktif. Ketuk Atur Anggaran untuk menetapkan target bulanan.', 'No active budget categories yet. Tap Set Budget to configure your monthly limit.')}
              </p>
              <button
                type="button"
                onClick={openSetBudget}
                className="px-4 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold"
              >
                {tx('Atur Anggaran Sekarang', 'Set Budget Now')}
              </button>
            </div>
          ) : (
            <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
              {enrichedBudgets.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBudgetId(b.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CircularRing
                      pct={b.pct}
                      color={b.color}
                      icon={getCategoryGlyph(b.category, b.color)}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {b.category}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                        {mask(formatNumberID(b.realSpent))} {tx('dari', 'of')} {mask(formatNumberID(b.monthlyLimit))}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-zinc-900 dark:text-white tabular-nums">
                        {mask(formatNumberID(b.left))}
                      </p>
                      <p className={`text-xs font-semibold ${b.paceColor}`}>{b.paceText}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Set Budget Modal (matching reference screenshot 18) */}
      {setBudgetModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSetBudgetModal(false)}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">Atur Anggaran</h3>
              <button
                type="button"
                onClick={() => {
                  const updatedList = budgets.map((b) => ({
                    ...b,
                    monthlyLimit: draftLimits[b.id] ?? b.monthlyLimit,
                  }));
                  onUpdateAllBudgets(draftTotal, draftRepeat, updatedList);
                  setSetBudgetModal(false);
                }}
                className="w-10 h-10 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center"
              >
                <Check className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-1">
              <input
                type="number"
                value={draftTotal}
                onChange={(e) => setDraftTotal(Number(e.target.value) || 0)}
                className="w-full text-center text-4xl font-extrabold bg-transparent text-zinc-900 dark:text-white tabular-nums outline-none"
              />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Total Anggaran · Des 2026
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                Dialokasikan ke kategori:{' '}
                {formatNumberID(
                  Object.values(draftLimits).reduce((s, v) => s + (Number(v) || 0), 0)
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                // Copy sum from previous month baseline
                const sum = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
                setDraftTotal(Math.max(sum, 34_000_000));
              }}
              className="w-full rounded-2xl border border-purple-200 dark:border-purple-900/50 bg-purple-50/70 dark:bg-purple-950/30 px-4 py-3 flex items-center justify-between text-xs font-bold text-purple-800 dark:text-purple-300"
            >
              <span className="flex items-center gap-2">
                <Copy className="w-4 h-4" />
                Salin dari Nov 2026
              </span>
              <span>Terapkan</span>
            </button>

            <div className="rounded-2xl bg-white dark:bg-zinc-800 p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  Ulangi setiap bulan
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Otomatis berlaku untuk bulan-bulan berikutnya
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftRepeat}
                onClick={() => setDraftRepeat((v) => !v)}
                className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors ${
                  draftRepeat
                    ? 'bg-emerald-700 justify-end'
                    : 'bg-zinc-300 dark:bg-zinc-600 justify-start'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="rounded-3xl bg-white dark:bg-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-700 overflow-hidden">
              {budgets.map((b) => (
                <div key={b.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-700 flex items-center justify-center shrink-0">
                      {getCategoryGlyph(b.category, b.color)}
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                      {b.category}
                    </span>
                  </div>
                  <input
                    type="number"
                    value={draftLimits[b.id] ?? b.monthlyLimit}
                    onChange={(e) =>
                      setDraftLimits((prev) => ({
                        ...prev,
                        [b.id]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 text-right rounded-lg bg-zinc-100 dark:bg-zinc-700 px-3 py-1.5 text-sm font-bold tabular-nums outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
