import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Share2, X, Check } from 'lucide-react';
import type { FinanceState, InsightStoryId } from '../types/finance';
import { formatCompactID } from '../utils/format';

interface InsightStoryModalProps {
  storyId: InsightStoryId | null;
  onClose: () => void;
  onSelectStory: (id: InsightStoryId) => void;
  state: FinanceState;
  monthLabel: string;
}

const STORY_ORDER: { id: InsightStoryId; title: string }[] = [
  { id: 'moneyFlow', title: 'Arus Uang' },
  { id: 'trend', title: 'Tren' },
  { id: 'forecast', title: 'Proyeksi' },
  { id: 'savingsRate', title: 'Rasio Tabungan' },
  { id: 'netWorth', title: 'Kekayaan Bersih' },
  { id: 'portfolio', title: 'Portofolio' },
  { id: 'cashDebit', title: 'Tunai & Debit' },
  { id: 'debtPayoff', title: 'Pelunasan Utang' },
  { id: 'goals', title: 'Kantung & Goals' },
];

interface ScrubPoint {
  label: string;
  value: number;
  compareValue?: number;
}

function InteractiveAreaChart({
  points,
  strokeColor,
  fillId,
  gradientTop,
  stepped = false,
  dashedCompare = false,
  valueFormatter = (v) => formatCompactID(v),
}: {
  points: ScrubPoint[];
  strokeColor: string;
  fillId: string;
  gradientTop: string;
  stepped?: boolean;
  dashedCompare?: boolean;
  valueFormatter?: (v: number) => string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const width = 360;
  const height = 190;
  const padX = 12;
  const padY = 18;

  const allVals = points.flatMap((p) => (p.compareValue !== undefined ? [p.value, p.compareValue] : [p.value]));
  const minVal = Math.min(...allVals, 0);
  const maxVal = Math.max(...allVals, 1);
  const span = maxVal - minVal || 1;

  const coords = points.map((p, i) => {
    const x = padX + (i / Math.max(1, points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (p.value - minVal) / span) * (height - padY * 2);
    const cy =
      p.compareValue !== undefined
        ? padY + (1 - (p.compareValue - minVal) / span) * (height - padY * 2)
        : undefined;
    return { x, y, cy, point: p };
  });

  const buildPath = (pts: { x: number; y: number }[], isStepped: boolean) => {
    if (pts.length === 0) return '';
    if (isStepped) {
      return pts.reduce((acc, pt, i) => {
        if (i === 0) return `M ${pt.x} ${pt.y}`;
        return `${acc} L ${pt.x} ${pts[i - 1].y} L ${pt.x} ${pt.y}`;
      }, '');
    }
    return pts.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = pts[i - 1];
      const cpx = (prev.x + pt.x) / 2;
      return `${acc} C ${cpx} ${prev.y}, ${cpx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
  };

  const mainLinePath = buildPath(coords, stepped);
  const areaPath =
    coords.length > 0
      ? `${mainLinePath} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`
      : '';

  const comparePts = coords
    .filter((c) => c.cy !== undefined)
    .map((c) => ({ x: c.x, y: c.cy as number }));
  const compareLinePath = dashedCompare && comparePts.length > 1 ? buildPath(comparePts, false) : '';

  const handlePointer = (clientX: number, rect: DOMRect) => {
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(rel * (points.length - 1));
    setActiveIdx(idx);
  };

  const active = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <div className="w-full select-none">
      <div className="h-6 flex items-center justify-center mb-1">
        {activeIdx !== null && active ? (
          <span className="text-xs font-medium text-white/90 tabular-nums">
            {active.point.label} · {valueFormatter(active.point.value)}
          </span>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 touch-none cursor-crosshair overflow-visible"
        onMouseMove={(e) => handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setActiveIdx(null)}
        onTouchMove={(e) => {
          if (e.touches[0]) {
            handlePointer(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
          }
        }}
        onTouchEnd={() => setActiveIdx(null)}
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={gradientTop} stopOpacity="0.45" />
            <stop offset="100%" stopColor={gradientTop} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {compareLinePath && (
          <path
            d={compareLinePath}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        )}

        <path d={areaPath} fill={`url(#${fillId})`} />
        <path
          d={mainLinePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {active && (
          <>
            {activeIdx !== null && (
              <line
                x1={active.x}
                y1={0}
                x2={active.x}
                y2={height}
                stroke="rgba(255,255,255,0.2)"
                strokeDasharray="3 3"
              />
            )}
            <circle cx={active.x} cy={active.y} r="5.5" fill={strokeColor} />
            <circle cx={active.x} cy={active.y} r="10" fill={strokeColor} fillOpacity="0.24" />
          </>
        )}
      </svg>
    </div>
  );
}

export const InsightStoryModal: React.FC<InsightStoryModalProps> = ({
  storyId,
  onClose,
  onSelectStory,
  state,
  monthLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(() => {
    const expenses = state.transactions.filter((t) => t.type === 'expense' && !t.excludeFromSpending);
    const incomes = state.transactions.filter((t) => t.type === 'income');
    const totalOut = expenses.reduce((s, t) => s + t.amount, 0);
    const totalIn = incomes.reduce((s, t) => s + t.amount, 0);
    const netFlow = totalIn - totalOut;
    const spentPct = totalIn > 0 ? Math.round((totalOut / totalIn) * 100) : 0;

    const cashDebitCards = state.cards.filter((c) => c.type === 'debit' || c.type === 'other');
    const cashDebitTotal = cashDebitCards.reduce((s, c) => s + c.balance, 0);

    const portfolioItems = state.assets.filter((a) => a.group === 'portfolio');
    const portfolioTotal = portfolioItems.reduce((s, a) => s + a.valueIdr, 0);
    const portfolioInvested = portfolioItems.reduce((s, a) => s + (a.investedIdr ?? a.valueIdr), 0);
    const portfolioGain = portfolioTotal - portfolioInvested;

    const allAssetsTotal = state.assets
      .filter((a) => a.group !== 'portfolio')
      .reduce((s, a) => s + a.valueIdr, 0);
    const totalAssetsOwned = allAssetsTotal + portfolioTotal;
    const totalDebts = state.debts.reduce((s, d) => s + d.remainingAmount, 0);
    const installmentRemaining = (state.installments || []).reduce(
      (s, i) => s + Math.max(0, i.tenorMonths - i.paidMonths) * i.monthlyAmount,
      0
    );
    const personalDebtRemaining = (state.debtReceivables || [])
      .filter((d) => d.kind === 'debt' && d.status !== 'settled')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const paylaterUsed = state.cards
      .filter((c) => c.type === 'paylater')
      .reduce((s, c) => s + c.usedThisMonth, 0);
    const totalOwe = totalDebts + paylaterUsed + installmentRemaining + personalDebtRemaining;
    const netWorth = Math.max(0, totalAssetsOwned - totalOwe);

    const totalSavedGoals = state.goals.reduce((s, g) => s + g.savedAmount, 0);
    const totalTargetGoals = state.goals.reduce((s, g) => s + g.targetAmount, 0);
    const totalMonthlyGoals = state.goals.reduce((s, g) => s + g.monthlyPlan, 0);

    return {
      totalOut,
      totalIn,
      netFlow,
      spentPct,
      cashDebitCards,
      cashDebitTotal,
      portfolioItems,
      portfolioTotal,
      portfolioInvested,
      portfolioGain,
      totalAssetsOwned,
      totalDebts,
      totalOwe,
      netWorth,
      totalSavedGoals,
      totalTargetGoals,
      totalMonthlyGoals,
    };
  }, [state]);

  if (!storyId) return null;

  const currentIdx = STORY_ORDER.findIndex((s) => s.id === storyId);
  const prevStory = STORY_ORDER[(currentIdx - 1 + STORY_ORDER.length) % STORY_ORDER.length];
  const nextStory = STORY_ORDER[(currentIdx + 1) % STORY_ORDER.length];

  const glowMap: Record<InsightStoryId, string> = {
    moneyFlow: 'radial-gradient(circle at 50% 35%, rgba(56, 107, 255, 0.24), rgba(11, 13, 20, 0.98) 70%)',
    trend: 'radial-gradient(circle at 50% 35%, rgba(236, 72, 153, 0.22), rgba(14, 11, 16, 0.98) 70%)',
    debtPayoff: 'radial-gradient(circle at 50% 35%, rgba(234, 88, 12, 0.22), rgba(14, 11, 10, 0.98) 70%)',
    savingsRate: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22), rgba(9, 14, 13, 0.98) 70%)',
    forecast: 'radial-gradient(circle at 50% 35%, rgba(139, 92, 246, 0.24), rgba(12, 11, 18, 0.98) 70%)',
    netWorth: 'radial-gradient(circle at 50% 35%, rgba(59, 130, 246, 0.24), rgba(10, 12, 18, 0.98) 70%)',
    portfolio: 'radial-gradient(circle at 50% 35%, rgba(168, 85, 247, 0.2), rgba(12, 11, 17, 0.98) 70%)',
    cashDebit: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22), rgba(10, 15, 14, 0.98) 70%)',
    goals: 'radial-gradient(circle at 50% 35%, rgba(34, 197, 94, 0.2), rgba(10, 15, 11, 0.98) 70%)',
  };

  const handleShare = () => {
    const summaryText = `Ringkasan FinLog (${monthLabel}): Kekayaan Bersih ${formatCompactID(metrics.netWorth)}, Pengeluaran ${formatCompactID(metrics.totalOut)}, Kantung & Goals ${formatCompactID(metrics.totalSavedGoals)}.`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summaryText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const renderBody = () => {
    switch (storyId) {
      case 'moneyFlow': {
        const pts: ScrubPoint[] = [
          { label: 'Jul', value: 18_400_000 },
          { label: 'Agu', value: 21_200_000 },
          { label: 'Sep', value: 16_900_000 },
          { label: 'Okt', value: 17_200_000 },
          { label: 'Nov', value: 22_400_000 },
          { label: 'Des', value: metrics.netFlow },
        ];
        return (
          <>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-blue-300">Arus Uang</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {formatCompactID(metrics.netFlow)}
              </p>
              <p className="text-sm text-zinc-400">Selisih bersih sejauh ini</p>
              <p className="text-sm font-semibold text-emerald-400">
                {metrics.spentPct}% pemasukan terpakai
              </p>
            </div>
            <div className="my-6">
              <InteractiveAreaChart
                points={pts}
                strokeColor="#93c5fd"
                fillId="flowGrad"
                gradientTop="#60a5fa"
              />
            </div>
            <div className="border-t border-white/10 pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Rata-rata masuk</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">33,8 Jt</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Rata-rata keluar</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">39,5 Jt</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Tersimpan</p>
                <p className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
                  {formatCompactID(metrics.netFlow)}
                </p>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-500 mt-5">
              Sentuh atau geser grafik untuk melihat tiap bulan
            </p>
          </>
        );
      }

      case 'trend': {
        const pts: ScrubPoint[] = [
          { label: '1 Des', value: 640_000, compareValue: 700_000 },
          { label: '2 Des', value: 3_717_700, compareValue: 2_100_000 },
          { label: '4 Des', value: 4_383_900, compareValue: 4_600_000 },
          { label: '5 Des', value: 5_306_400, compareValue: 6_200_000 },
          { label: '6 Des', value: 7_612_400, compareValue: 7_900_000 },
          { label: '8 Des', value: 7_961_400, compareValue: 8_400_000 },
          { label: '9 Des', value: metrics.totalOut, compareValue: 9_100_000 },
        ];
        return (
          <>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-pink-300">Tren Pengeluaran</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {formatCompactID(metrics.totalOut)}
              </p>
              <p className="text-sm text-zinc-400">Terpakai sejauh ini</p>
              <p className="text-sm font-semibold text-emerald-400">↓ 4% dibanding Nov</p>
              <div className="flex items-center justify-center gap-4 text-xs text-zinc-300 pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-pink-400" /> Des
                </span>
                <span className="flex items-center gap-1.5 text-zinc-400">
                  <span className="w-3 border-t border-dashed border-zinc-400" /> Nov
                </span>
              </div>
            </div>
            <div className="my-6">
              <InteractiveAreaChart
                points={pts}
                strokeColor="#f472b6"
                fillId="trendGrad"
                gradientTop="#ec4899"
                dashedCompare
              />
            </div>
            <div className="border-t border-white/10 pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Rata-rata harian</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(Math.round(metrics.totalOut / 9))}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Proyeksi bulan</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(Math.round((metrics.totalOut / 9) * 31))}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Hari terbesar</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">3,6 Jt</p>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-500 mt-5">
              Sentuh atau geser grafik untuk melihat tiap hari
            </p>
          </>
        );
      }

      case 'forecast': {
        const startCash = metrics.cashDebitTotal;
        const pts: ScrubPoint[] = [
          { label: '9 Des', value: startCash },
          { label: '14 Des', value: Math.max(0, startCash - Math.min(startCash, 1_200_000)) },
          { label: '18 Des', value: Math.max(0, startCash - Math.min(startCash, 2_800_000)) },
          { label: '22 Des', value: Math.max(0, startCash - Math.min(startCash, 5_400_000)) },
          { label: '26 Des', value: Math.max(0, startCash - Math.min(startCash, 8_100_000)) },
          { label: '31 Des', value: Math.max(0, startCash - Math.min(startCash, 11_375_000)) },
        ];
        const endVal = pts[pts.length - 1].value;
        return (
          <>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-violet-300">Proyeksi Saldo</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {formatCompactID(endVal)}
              </p>
              <p className="text-sm text-zinc-400">Pada 31 Des</p>
              <p className="text-sm font-semibold text-rose-400">↓ 11,4 Jt dari hari ini</p>
            </div>
            <div className="my-6">
              <InteractiveAreaChart
                points={pts}
                strokeColor="#a78bfa"
                fillId="forecastGrad"
                gradientTop="#8b5cf6"
                stepped
              />
            </div>
            <div className="border-t border-white/10 pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Titik terendah</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(Math.max(0, endVal - 4_000_000))}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Akan masuk</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">0</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Akan keluar</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">11,4 Jt</p>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-500 mt-5">
              Sentuh atau geser grafik untuk melihat proyeksi harian
            </p>
          </>
        );
      }

      case 'savingsRate': {
        const rate = metrics.totalIn > 0 ? Math.round(((metrics.totalIn - metrics.totalOut) / metrics.totalIn) * 100) : 0;
        const pts: ScrubPoint[] = [
          { label: 'Jul', value: -12 },
          { label: 'Agu', value: 14 },
          { label: 'Sep', value: 18 },
          { label: 'Okt', value: 8 },
          { label: 'Nov', value: 12 },
          { label: 'Des', value: rate },
        ];
        return (
          <>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-emerald-300">Rasio Tabungan</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {rate}%
              </p>
              <p className="text-sm text-zinc-400">Desember</p>
              <p className="text-sm font-semibold text-emerald-400">↑ 18 poin vs rata-rata</p>
            </div>
            <div className="my-6">
              <InteractiveAreaChart
                points={pts}
                strokeColor="#34d399"
                fillId="savGrad"
                gradientTop="#10b981"
                valueFormatter={(v) => `${v}%`}
              />
            </div>
            <div className="border-t border-white/10 pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Rata-rata 12 bln</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">14%</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Bulan terbaik</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">63%</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Tersimpan thn ini</p>
                <p className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
                  +{formatCompactID(Math.max(0, metrics.netFlow))}
                </p>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-500 mt-5">
              Sentuh atau geser grafik untuk melihat tiap bulan
            </p>
          </>
        );
      }

      case 'netWorth': {
        const timeline = state.netWorthTimeline && state.netWorthTimeline.length > 0
          ? state.netWorthTimeline
          : [
              { monthLabel: 'Jul', assets: metrics.totalAssetsOwned * 0.9, debts: metrics.totalOwe, netWorth: Math.round(metrics.netWorth * 0.89) },
              { monthLabel: 'Agu', assets: metrics.totalAssetsOwned * 0.92, debts: metrics.totalOwe, netWorth: Math.round(metrics.netWorth * 0.91) },
              { monthLabel: 'Sep', assets: metrics.totalAssetsOwned * 0.94, debts: metrics.totalOwe, netWorth: Math.round(metrics.netWorth * 0.93) },
              { monthLabel: 'Okt', assets: metrics.totalAssetsOwned * 0.96, debts: metrics.totalOwe, netWorth: Math.round(metrics.netWorth * 0.96) },
              { monthLabel: 'Nov', assets: metrics.totalAssetsOwned * 0.98, debts: metrics.totalOwe, netWorth: Math.round(metrics.netWorth * 0.985) },
              { monthLabel: 'Des', assets: metrics.totalAssetsOwned, debts: metrics.totalOwe, netWorth: metrics.netWorth },
            ];
        const pts: ScrubPoint[] = timeline.map((snap, idx) => ({
          label: snap.monthLabel,
          value: idx === timeline.length - 1 ? metrics.netWorth : snap.netWorth,
          compareValue: snap.assets,
        }));
        const firstVal = pts[0]?.value || metrics.netWorth;
        const growthDiff = metrics.netWorth - firstVal;
        const liquidShare =
          metrics.totalAssetsOwned > 0
            ? Math.round(((metrics.cashDebitTotal + metrics.portfolioTotal) / metrics.totalAssetsOwned) * 100)
            : 0;
        return (
          <>
            <div className="text-center space-y-2">
              <p className="text-sm font-semibold text-blue-300">Linimasa Kekayaan Bersih</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {formatCompactID(metrics.netWorth)}
              </p>
              <p className="text-sm text-zinc-400">Net Worth Timeline ({timeline.length} bulan)</p>
              <p className="text-sm font-semibold text-emerald-400 tabular-nums">
                {growthDiff >= 0 ? '↑' : '↓'} {formatCompactID(Math.abs(growthDiff))} dibanding {pts[0]?.label}
              </p>
            </div>
            <div className="my-6">
              <InteractiveAreaChart
                points={pts}
                strokeColor="#93c5fd"
                fillId="nwGrad"
                gradientTop="#3b82f6"
              />
            </div>
            <div className="border-t border-white/10 pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Total aset</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.totalAssetsOwned)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Total utang</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.totalOwe)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Porsi likuid</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">{liquidShare}%</p>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-500 mt-5">
              Sentuh atau geser grafik untuk melihat tiap bulan
            </p>
          </>
        );
      }

      case 'portfolio': {
        const colors = ['#3b82f6', '#ea580c', '#10b981', '#eab308', '#ec4899', '#8b5cf6'];
        const items = metrics.portfolioItems.slice(0, 6);
        const total = metrics.portfolioTotal || 1;
        const radius = 84;
        const circumference = 2 * Math.PI * radius;
        let accumulated = 0;

        return (
          <>
            <div className="relative flex items-center justify-center my-3">
              <svg width="210" height="210" viewBox="0 0 210 210" className="-rotate-90">
                {items.map((item, idx) => {
                  const pct = item.valueIdr / total;
                  const segLen = Math.max(8, pct * circumference - 12);
                  const offset = -accumulated;
                  accumulated += pct * circumference;
                  return (
                    <circle
                      key={item.id}
                      cx="105"
                      cy="105"
                      r={radius}
                      fill="none"
                      stroke={colors[idx % colors.length]}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${segLen} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <p className="text-xs font-semibold text-purple-300">Portofolio</p>
                <p className="text-3xl font-extrabold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.portfolioTotal)}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">Total Nilai</p>
              </div>
            </div>

            <div className="space-y-3 mt-4">
              {items.map((item, idx) => {
                const pct = Math.round((item.valueIdr / total) * 100);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border-b border-white/10 pb-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: colors[idx % colors.length] }}
                      />
                      <span className="text-zinc-200 truncate">{item.name}</span>
                    </div>
                    <span className="font-semibold text-white tabular-nums">{pct}%</span>
                  </div>
                );
              })}
            </div>

            <div className="pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Kepemilikan</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {items.reduce((s, i) => s + (i.holdingsCount ?? 1), 0)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Modal Disetor</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.portfolioInvested)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Imbal Hasil</p>
                <p className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
                  +{formatCompactID(metrics.portfolioGain)}
                </p>
              </div>
            </div>
          </>
        );
      }

      case 'cashDebit': {
        const monthlyNeed = state.totalBudget ?? 0;
        const monthsCovered =
          monthlyNeed > 0
            ? (metrics.cashDebitTotal / monthlyNeed).toFixed(1).replace('.', ',')
            : metrics.cashDebitTotal > 0
            ? '∞'
            : '0';
        return (
          <>
            <div className="text-center space-y-2 mb-6">
              <p className="text-sm font-semibold text-emerald-300">Tunai & Debit</p>
              <p className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white tabular-nums break-words">
                {formatCompactID(metrics.cashDebitTotal)}
              </p>
              <p className="text-sm text-zinc-400">Di seluruh akun Anda</p>
              <p className="text-sm font-semibold text-amber-400">
                Cukup untuk {monthsCovered} bulan pengeluaran
              </p>
            </div>
            <div className="space-y-3">
              {metrics.cashDebitCards.slice(0, 5).map((card) => (
                <div
                  key={card.id}
                  className="flex items-center justify-between border-b border-white/10 pb-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                    <span className="text-zinc-200 truncate">{card.name}</span>
                  </div>
                  <span className="font-semibold text-white tabular-nums">
                    {formatCompactID(card.balance)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Jumlah Akun</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {metrics.cashDebitCards.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Uang Masuk</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.totalIn)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Uang Keluar</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.totalOut)}
                </p>
              </div>
            </div>
          </>
        );
      }

      case 'debtPayoff': {
        const monthlyPayments = state.debts.reduce((s, d) => s + d.monthlyPayment, 0);
        return (
          <>
            <div className="text-center space-y-2 mb-6">
              <p className="text-sm font-semibold text-orange-300">Pelunasan Utang</p>
              <p className="text-5xl font-extrabold tracking-tight text-white">Mar 2028</p>
              <p className="text-sm text-zinc-400">Estimasi bebas utang</p>
              <p className="text-sm font-semibold text-zinc-200 tabular-nums">
                {formatCompactID(metrics.totalDebts)} tersisa
              </p>
            </div>
            <div className="space-y-3">
              {state.debts.length === 0 ? (
                <p className="text-center text-sm text-zinc-400 py-6">Tidak ada catatan utang aktif.</p>
              ) : (
                state.debts.map((debt) => (
                  <div
                    key={debt.id}
                    className="flex items-center justify-between border-b border-white/10 pb-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" />
                      <span className="text-zinc-200 truncate">{debt.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {debt.lender && <span className="text-xs text-zinc-400">{debt.lender}</span>}
                      <span className="font-semibold text-white tabular-nums">
                        {formatCompactID(debt.remainingAmount)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Cicilan / bln</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(monthlyPayments)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Bunga dihemat</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">-</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Lebih cepat</p>
                <p className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">7 bln</p>
              </div>
            </div>
          </>
        );
      }

      case 'goals': {
        const stillToSave = Math.max(0, metrics.totalTargetGoals - metrics.totalSavedGoals);
        return (
          <>
            <div className="text-center space-y-2 mb-6">
              <p className="text-sm font-semibold text-emerald-300">Kantung &amp; Goals</p>
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {formatCompactID(metrics.totalSavedGoals)}
              </p>
              <p className="text-sm text-zinc-400">Terkumpul untuk semua target</p>
              <p className="text-sm font-semibold text-emerald-400">
                {state.goals.length} dari {state.goals.length} sesuai jalur
              </p>
            </div>
            <div className="space-y-3">
              {state.goals.slice(0, 5).map((g) => {
                const pct = Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100);
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between border-b border-white/10 pb-3 text-sm gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      <span className="text-zinc-200 truncate">{g.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-xs text-zinc-400">
                        {formatCompactID(g.savedAmount)} / {formatCompactID(g.targetAmount)}
                      </span>
                      <span className="font-bold text-white">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-5 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-zinc-400">Setoran / bln</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(metrics.totalMonthlyGoals)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Target terdekat</p>
                <p className="text-lg font-bold text-white mt-0.5">
                  {state.goals[1]?.targetDateLabel || state.goals[0]?.targetDateLabel || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Sisa dibutuhkan</p>
                <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatCompactID(stillToSave)}
                </p>
              </div>
            </div>
          </>
        );
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[440px] sm:rounded-[34px] overflow-y-auto flex flex-col justify-between p-6 text-white shadow-2xl border border-white/10"
        style={{ background: glowMap[storyId] }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Salin ringkasan"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Share2 className="w-5 h-5" />}
          </button>

          <div className="px-4 py-2 rounded-full bg-white/10 text-sm font-semibold">
            {monthLabel}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup insight"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content */}
        <div className="my-auto py-6">{renderBody()}</div>

        {/* Story Navigation Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => onSelectStory(prevStory.id)}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white py-2 px-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="truncate max-w-[100px]">{prevStory.title}</span>
          </button>

          <div className="flex items-center gap-1">
            {STORY_ORDER.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.title}
                onClick={() => onSelectStory(s.id)}
                className={`h-1.5 rounded-full transition-all ${
                  s.id === storyId ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/50'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => onSelectStory(nextStory.id)}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white py-2 px-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
          >
            <span className="truncate max-w-[100px]">{nextStory.title}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
