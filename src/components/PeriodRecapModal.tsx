import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BellRing,
  Calendar,
  CheckCircle2,
  Download,
  PieChart,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type { FinanceState } from '../types/finance';
import { formatCompactID, formatNumberID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import {
  computePeriodRecap,
  formatPeriodLabel,
  getAvailableRecapPeriods,
  type PeriodAchievementRecap,
  type RecapNotificationItem,
  type RecapPeriodKind,
} from '../utils/periodRecap';
import {
  generatePeriodRecapPdf,
  sharePdfFile,
  type GeneratedPdfResult,
} from '../utils/recapPdf';
import { PdfShareModal } from './PdfShareModal';

interface RecapNotificationBannerProps {
  notifications: RecapNotificationItem[];
  state: FinanceState;
  workspaceName: string;
  hideAmounts: boolean;
  onOpenRecap: (kind: RecapPeriodKind, periodKey: string, notificationId?: string) => void;
  onDismissNotification: (id: string) => void;
}

export const RecapNotificationBanner: React.FC<RecapNotificationBannerProps> = ({
  notifications,
  state,
  workspaceName,
  hideAmounts,
  onOpenRecap,
  onDismissNotification,
}) => {
  const { lang, tx } = useLanguage();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [busyPdf, setBusyPdf] = useState(false);

  const safeIndex = Math.min(selectedIndex, Math.max(0, notifications.length - 1));
  const activeNotif = notifications[safeIndex];

  const recap = useMemo(() => {
    if (!activeNotif) return null;
    return computePeriodRecap(state, activeNotif.kind, activeNotif.periodKey);
  }, [activeNotif, state]);

  if (!activeNotif || !recap) return null;

  const isYearly = activeNotif.kind === 'yearly';
  const mask = (v: string) => (hideAmounts ? '••••••' : v);
  const periodTitle = lang === 'en' ? recap.periodLabelEn : recap.periodLabelId;

  const triggerLabel =
    activeNotif.triggerReason === 'year_rollover'
      ? tx('Pergantian Tahun Terdeteksi', 'New Year Rollover Detected')
      : activeNotif.triggerReason === 'year_end_preview'
      ? tx('Kilas Pencapaian Tutup Tahun', 'Year-End Achievement Summary')
      : tx('Pergantian Bulan Terdeteksi', 'New Month Rollover Detected');

  const handleQuickPdf = async () => {
    try {
      setBusyPdf(true);
      const res = await generatePeriodRecapPdf(recap, state, workspaceName, lang, hideAmounts);
      setPdfResult(res);
    } finally {
      setBusyPdf(false);
    }
  };

  // Build mini sparkline path from recap chartPoints
  const sparkPoints = recap.chartPoints;
  const maxSpark = Math.max(1, ...sparkPoints.map((p) => Math.max(p.income, p.expense)));

  return (
    <>
      <div
        className={`rounded-[26px] p-4 sm:p-5 text-white relative overflow-hidden border shadow-sm transition-all ${
          isYearly
            ? 'bg-gradient-to-br from-[#090d1f] via-[#1e1b4b] to-[#065f46] border-indigo-700/40'
            : 'bg-gradient-to-br from-slate-900 via-sky-900 to-emerald-800 border-sky-700/40'
        }`}
      >
        <div className="relative z-10 space-y-3">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wide text-emerald-300 flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {triggerLabel} · {workspaceName}
                </span>
              </p>
              <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white mt-0.5 truncate">
                {periodTitle}
              </h3>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {notifications.length > 1 && (
                <div className="flex items-center gap-1 mr-1">
                  {notifications.map((n, idx) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition ${
                        idx === safeIndex
                          ? 'bg-white text-zinc-900'
                          : 'bg-white/15 text-white/80 hover:bg-white/25'
                      }`}
                    >
                      {n.kind === 'yearly' ? tx('Tahun', 'Year') : tx('Bulan', 'Month')}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => onDismissNotification(activeNotif.id)}
                aria-label={tx('Tutup notifikasi rekap', 'Dismiss recap notification')}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mini Live Infographic Strip */}
          <div className="grid grid-cols-12 gap-3 items-center rounded-2xl bg-black/25 border border-white/10 p-3">
            <div className="col-span-7 sm:col-span-8 min-w-0 space-y-1">
              <p className="text-[11px] text-white/75 font-semibold truncate">
                {recap.netCashflow >= 0
                  ? tx('Surplus Arus Kas Bersih', 'Net Cashflow Surplus')
                  : tx('Selisih Arus Kas', 'Net Cashflow')}
              </p>
              <p className="text-xl sm:text-2xl font-extrabold tabular-nums truncate">
                {mask(
                  `${recap.netCashflow >= 0 ? '+' : '-'}${formatCompactID(Math.abs(recap.netCashflow))}`
                )}
              </p>
              <p className="text-[11px] text-white/80 tabular-nums truncate">
                {tx('Tabungan', 'Savings')} {recap.savingsRatePct}% · {tx('Kekayaan', 'Net Worth')}{' '}
                {mask(formatCompactID(recap.endNetWorth))}
              </p>
            </div>

            {/* Mini Bar Chart Preview */}
            <div className="col-span-5 sm:col-span-4 flex items-end justify-end gap-1 h-12 px-1">
              {sparkPoints.slice(-8).map((pt, i) => {
                const inH = Math.max(12, Math.round((pt.income / maxSpark) * 100));
                const exH = Math.max(10, Math.round((pt.expense / maxSpark) * 100));
                return (
                  <div key={`${pt.label}-${i}`} className="flex items-end gap-0.5 h-full">
                    <div
                      className="w-1.5 rounded-t bg-emerald-400/90"
                      style={{ height: `${inH}%` }}
                    />
                    <div
                      className="w-1.5 rounded-t bg-rose-400/90"
                      style={{ height: `${exH}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[11px] text-white/75 truncate">
              {recap.achievements.length > 0
                ? lang === 'en'
                  ? recap.achievements[0].detailEn
                  : recap.achievements[0].detailId
                : tx(
                    'Lihat infografis ringkasan & simpan sebagai PDF lengkap.',
                    'Inspect your visual infographic & save as a complete PDF.'
                  )}
            </p>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                disabled={busyPdf}
                onClick={handleQuickPdf}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {busyPdf ? '...' : tx('Simpan PDF', 'Save PDF')}
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenRecap(activeNotif.kind, activeNotif.periodKey, activeNotif.id)
                }
                className="px-4 py-2 rounded-xl bg-white text-zinc-900 text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:bg-zinc-100 transition whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                {tx('Preview Infografis', 'Preview Infographic')}
              </button>
            </div>
          </div>
        </div>
      </div>

      <PdfShareModal pdfResult={pdfResult} onClose={() => setPdfResult(null)} />
    </>
  );
};

interface PeriodRecapModalProps {
  open: boolean;
  initialKind: RecapPeriodKind;
  initialPeriodKey: string;
  state: FinanceState;
  workspaceName: string;
  hideAmounts: boolean;
  onClose: () => void;
}

export const PeriodRecapModal: React.FC<PeriodRecapModalProps> = ({
  open,
  initialKind,
  initialPeriodKey,
  state,
  workspaceName,
  hideAmounts,
  onClose,
}) => {
  const { lang, tx } = useLanguage();
  const [kind, setKind] = useState<RecapPeriodKind>(initialKind);
  const [periodKey, setPeriodKey] = useState<string>(initialPeriodKey);
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [busyPdf, setBusyPdf] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Sync when modal opens with new target
  React.useEffect(() => {
    if (open) {
      setKind(initialKind);
      setPeriodKey(initialPeriodKey);
      setShareFeedback(null);
    }
  }, [open, initialKind, initialPeriodKey]);

  const available = useMemo(() => getAvailableRecapPeriods(state), [state]);

  const resolvedPeriodKey = useMemo(() => {
    const list = kind === 'yearly' ? available.yearly : available.monthly;
    if (list.includes(periodKey)) return periodKey;
    return list[0] || periodKey;
  }, [available, kind, periodKey]);

  const recap: PeriodAchievementRecap = useMemo(
    () => computePeriodRecap(state, kind, resolvedPeriodKey),
    [state, kind, resolvedPeriodKey]
  );

  if (!open) return null;

  const isYearly = kind === 'yearly';
  const mask = (v: string) => (hideAmounts ? '••••••' : v);

  const handleSwitchKind = (nextKind: RecapPeriodKind) => {
    setKind(nextKind);
    const list = nextKind === 'yearly' ? available.yearly : available.monthly;
    if (list[0]) setPeriodKey(list[0]);
  };

  const handlePreviewPdf = async () => {
    try {
      setBusyPdf(true);
      const res = await generatePeriodRecapPdf(recap, state, workspaceName, lang, hideAmounts);
      setPdfResult(res);
    } finally {
      setBusyPdf(false);
    }
  };

  const handleDirectShare = async () => {
    try {
      setBusyPdf(true);
      const res = await generatePeriodRecapPdf(recap, state, workspaceName, lang, hideAmounts);
      const status = await sharePdfFile(res.blob, res.filename, res.title, res.title);
      setShareFeedback(
        status === 'shared'
          ? tx('Laporan PDF berhasil dibagikan!', 'PDF report shared!')
          : tx('Laporan PDF lengkap diunduh ke perangkat.', 'Complete PDF report saved to device.')
      );
      setTimeout(() => setShareFeedback(null), 3000);
    } catch {
      // cancelled share
    } finally {
      setBusyPdf(false);
    }
  };

  // SVG Chart Metrics
  const pts = recap.chartPoints;
  const maxFlow = Math.max(1, ...pts.map((p) => Math.max(p.income, p.expense)));
  const nwVals = pts.map((p) => p.netWorth);
  const minNw = Math.min(...nwVals);
  const maxNw = Math.max(...nwVals);
  const nwSpan = Math.max(1, maxNw - minNw);

  const svgW = 560;
  const svgH = 155;
  const padX = 24;
  const padY = 18;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const colW = plotW / Math.max(1, pts.length);

  const nwPath = pts
    .map((pt, idx) => {
      const cx = padX + idx * colW + colW / 2;
      const norm = nwSpan > 1 ? (pt.netWorth - minNw) / nwSpan : 0.5;
      const cy = padY + plotH - 8 - norm * (plotH - 20);
      return `${idx === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
    })
    .join(' ');

  // SVG Donut Ring for Top Categories
  const ringSize = 112;
  const strokeW = 14;
  const radius = (ringSize - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const cashflowRatioIn =
    recap.totalIncome + recap.totalExpense > 0
      ? Math.round((recap.totalIncome / (recap.totalIncome + recap.totalExpense)) * 100)
      : 50;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-[32px] sm:rounded-[32px] bg-[#f6f7f9] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Modal Header */}
          <div className="px-4 sm:px-6 pt-4 pb-3 bg-white dark:bg-zinc-900 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-sky-600 dark:text-sky-400 truncate">
                {workspaceName} · {tx('Laporan Pencapaian Otomatis', 'Automated Achievement Report')}
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-white truncate">
                {lang === 'en' ? recap.periodLabelEn : recap.periodLabelId}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tx('Tutup infografis', 'Close infographic')}
              className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Period Switcher Bar */}
          <div className="px-4 sm:px-6 py-2.5 bg-white/80 dark:bg-zinc-900/80 border-b border-zinc-200/60 dark:border-zinc-800/80 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
              <button
                type="button"
                onClick={() => handleSwitchKind('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  kind === 'monthly'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tx('Rekap Bulanan', 'Monthly Recap')}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchKind('yearly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  kind === 'yearly'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tx('Rekap Tahunan', 'Annual Recap')}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-zinc-500" />
              <select
                aria-label={tx('Pilih periode rekap', 'Select recap period')}
                value={resolvedPeriodKey}
                onChange={(e) => setPeriodKey(e.target.value)}
                className="rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700 px-3 py-1.5 text-xs font-bold text-zinc-900 dark:text-white outline-none"
              >
                {(kind === 'yearly' ? available.yearly : available.monthly).map((key) => (
                  <option key={key} value={key}>
                    {formatPeriodLabel(kind, key, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scrollable Infographic Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* 1. Hero Visual Infographic Card */}
            <div
              className={`rounded-[26px] p-5 sm:p-6 text-white relative overflow-hidden ${
                isYearly
                  ? 'bg-gradient-to-br from-[#090d1f] via-[#1e1b4b] to-[#065f46]'
                  : 'bg-gradient-to-br from-slate-900 via-sky-900 to-emerald-800'
              }`}
            >
              <div className="relative z-10 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      {lang === 'en' ? recap.subtitleEn : recap.subtitleId}
                    </p>
                    <p className="text-xs text-white/75 mt-2">
                      {recap.netCashflow >= 0
                        ? tx('Surplus Arus Kas Bersih', 'Net Cashflow Surplus')
                        : tx('Selisih Arus Kas Bersih', 'Net Cashflow Deficit')}
                    </p>
                    <p className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums mt-0.5">
                      {mask(
                        `${recap.netCashflow >= 0 ? '+' : '-'}Rp ${formatNumberID(Math.abs(recap.netCashflow))}`
                      )}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-white/70 font-semibold">
                      {tx('Rasio Tabungan', 'Savings Rate')}
                    </p>
                    <p className="text-2xl font-extrabold text-emerald-300 tabular-nums">
                      {recap.savingsRatePct}%
                    </p>
                  </div>
                </div>

                {/* Proportional Income vs Expense Bar */}
                <div className="space-y-1.5">
                  <div className="h-3 rounded-full bg-white/15 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${cashflowRatioIn}%` }}
                    />
                    <div
                      className="h-full bg-rose-400 transition-all"
                      style={{ width: `${100 - cashflowRatioIn}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold tabular-nums text-white/90">
                    <span>
                      {tx('Masuk', 'Income')}: {mask(formatCompactID(recap.totalIncome))}
                    </span>
                    <span>
                      {tx('Keluar', 'Spending')}: {mask(formatCompactID(recap.totalExpense))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. KPI Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                  {tx('Rata-rata/Hari', 'Daily Avg')}
                </p>
                <p className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {mask(formatCompactID(recap.avgDailySpend))}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                  {tx('Pagu Anggaran', 'Budget Used')}
                </p>
                <p className="text-base sm:text-lg font-extrabold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5 truncate">
                  {recap.budgetAdherencePct}%
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                  {tx('Aktivitas Log', 'Logged Entries')}
                </p>
                <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 truncate">
                  {recap.txCount}
                </p>
              </div>
            </div>

            {/* 3. SVG Cashflow & Net Worth Infographic Chart */}
            <div className="rounded-[24px] bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                    {isYearly
                      ? tx('Arus Kas & Pertumbuhan Kekayaan 12 Bulan', '12-Month Cashflow & Net Worth Curve')
                      : tx('Pola Arus Kas Mingguan & Kekayaan Bersih', 'Weekly Cashflow & Net Worth Trend')}
                  </h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {tx('Perbandingan pemasukan, pengeluaran, dan garis kekayaan bersih', 'Comparison of income, spending, and net worth trendline')}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 shrink-0">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                    {tx('Masuk', 'In')}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-400" />
                    {tx('Keluar', 'Out')}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-3 h-0.5 bg-sky-500" />
                    NW
                  </span>
                </div>
              </div>

              <div className="w-full overflow-hidden">
                <svg viewBox={`0 0 ${svgW} ${svgH + 22}`} className="w-full h-auto">
                  {[0.25, 0.5, 0.75, 1].map((frac) => (
                    <line
                      key={frac}
                      x1={padX}
                      x2={svgW - padX}
                      y1={padY + plotH * frac}
                      y2={padY + plotH * frac}
                      stroke="currentColor"
                      className="text-zinc-200 dark:text-zinc-800"
                      strokeDasharray="3 3"
                    />
                  ))}

                  {pts.map((pt, idx) => {
                    const cx = padX + idx * colW + colW / 2;
                    const barW = Math.min(16, Math.max(6, colW * 0.28));
                    const inH = Math.max(2, (pt.income / maxFlow) * (plotH - 8));
                    const exH = Math.max(2, (pt.expense / maxFlow) * (plotH - 8));
                    return (
                      <g key={`${pt.label}-${idx}`}>
                        <rect
                          x={cx - barW - 1.5}
                          y={padY + plotH - inH}
                          width={barW}
                          height={inH}
                          rx={3}
                          fill="#10b981"
                        />
                        <rect
                          x={cx + 1.5}
                          y={padY + plotH - exH}
                          width={barW}
                          height={exH}
                          rx={3}
                          fill="#fb7185"
                        />
                        <text
                          x={cx}
                          y={svgH + 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#71717a"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}

                  {pts.length > 1 && maxNw > 0 && (
                    <>
                      <path
                        d={nwPath}
                        fill="none"
                        stroke="#0284c7"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {pts.map((pt, idx) => {
                        const cx = padX + idx * colW + colW / 2;
                        const norm = nwSpan > 1 ? (pt.netWorth - minNw) / nwSpan : 0.5;
                        const cy = padY + plotH - 8 - norm * (plotH - 20);
                        return (
                          <circle
                            key={`nw-${idx}`}
                            cx={cx}
                            cy={cy}
                            r="3.2"
                            fill="#ffffff"
                            stroke="#0284c7"
                            strokeWidth="2"
                          />
                        );
                      })}
                    </>
                  )}
                </svg>
              </div>
            </div>

            {/* 4. Top Spending Categories Donut + Breakdown */}
            <div className="rounded-[24px] bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-sky-600" />
                  {tx('Kategori Pengeluaran Teratas', 'Top Spending Categories')}
                </h4>
                <span className="text-xs font-bold text-zinc-500 tabular-nums">
                  {mask(formatCompactID(recap.totalExpense))}
                </span>
              </div>

              {recap.allCategories.length > 0 ? (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative shrink-0">
                    <svg width={ringSize} height={ringSize} className="-rotate-90">
                      <circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={strokeW}
                        className="text-zinc-100 dark:text-zinc-800"
                      />
                      {recap.allCategories.map((cat) => {
                        const segLen = (cat.pct / 100) * circumference;
                        const el = (
                          <circle
                            key={cat.category}
                            cx={ringSize / 2}
                            cy={ringSize / 2}
                            r={radius}
                            fill="none"
                            stroke={cat.color}
                            strokeWidth={strokeW}
                            strokeDasharray={`${segLen} ${circumference}`}
                            strokeDashoffset={-runningOffset}
                          />
                        );
                        runningOffset += segLen;
                        return el;
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase">
                        {tx('Total', 'Total')}
                      </span>
                      <span className="text-xs font-extrabold text-zinc-900 dark:text-white tabular-nums truncate max-w-[74px]">
                        {mask(formatCompactID(recap.totalExpense))}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    {recap.allCategories.map((cat) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="flex items-center gap-2 font-bold text-zinc-800 dark:text-zinc-200 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate">{cat.category}</span>
                          </span>
                          <span className="font-extrabold text-zinc-900 dark:text-white tabular-nums shrink-0">
                            {mask(formatCompactID(cat.amount))} · {cat.pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center">
                  {tx(
                    'Belum ada transaksi pengeluaran tercatat pada periode ini.',
                    'No expense transactions logged in this period yet.'
                  )}
                </p>
              )}
            </div>

            {/* 5. Financial Milestones & Achievements Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-sky-50/90 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/40 p-3.5">
                <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {tx('Kekayaan Bersih', 'Net Worth')}
                </p>
                <p className="text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums mt-1">
                  {mask(
                    `${recap.netWorthDelta >= 0 ? '+' : '-'}${formatCompactID(Math.abs(recap.netWorthDelta))}`
                  )}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                  {recap.netWorthDeltaPct >= 0 ? '+' : ''}
                  {recap.netWorthDeltaPct}% · {mask(formatCompactID(recap.endNetWorth))}
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 p-3.5">
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" />
                  {tx('Kantung & Goals', 'Pockets & Goals')}
                </p>
                <p className="text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums mt-1">
                  {recap.goalsPct}% {tx('Tercapai', 'Funded')}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                  {mask(formatCompactID(recap.goalsSavedTotal))} · {recap.topGoalName}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 p-3.5">
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {tx('Tagihan Rutin', 'Bills Settled')}
                </p>
                <p className="text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums mt-1">
                  {recap.billsPaidCount} / {recap.billsTotalCount} {tx('Lunas', 'Paid')}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
                  {tx('Disiplin pembayaran tagihan', 'Recurring bill commitment')}
                </p>
              </div>

              <div className="rounded-2xl bg-violet-50/90 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900/40 p-3.5">
                <p className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5" />
                  {tx('Cicilan & Utang', 'Installments & Debt')}
                </p>
                <p className="text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums mt-1">
                  {recap.installmentsPaidMonthsTotal}/{Math.max(1, recap.installmentsTenorMonthsTotal)}{' '}
                  {tx('Tenor', 'Mos')}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                  {tx('Terbayar', 'Paid')}: {mask(formatCompactID(recap.debtPaidTotal))}
                </p>
              </div>
            </div>

            {/* 6. Earned Achievements List */}
            {recap.achievements.length > 0 && (
              <div className="rounded-[24px] bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2.5">
                <h4 className="text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-500" />
                  {tx('Sorotan Pencapaian Periode Ini', 'Key Highlights This Period')}
                </h4>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {recap.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                          {lang === 'en' ? ach.titleEn : ach.titleId}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {lang === 'en' ? ach.detailEn : ach.detailId}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0 flex items-center gap-0.5">
                        {hideAmounts ? '••••' : ach.metricText}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {shareFeedback && (
              <div className="rounded-2xl bg-emerald-600 text-white px-4 py-2.5 text-xs font-bold text-center">
                {shareFeedback}
              </div>
            )}
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-zinc-900 border-t border-zinc-200/80 dark:border-zinc-800 grid grid-cols-2 gap-2.5 shrink-0">
            <button
              type="button"
              disabled={busyPdf}
              onClick={handlePreviewPdf}
              className="py-3 px-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              {busyPdf ? tx('Menyiapkan PDF...', 'Generating PDF...') : tx('Simpan / Preview PDF', 'Save / Preview PDF')}
            </button>
            <button
              type="button"
              disabled={busyPdf}
              onClick={handleDirectShare}
              className="py-3 px-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              {tx('Bagikan PDF', 'Share PDF')}
            </button>
          </div>
        </div>
      </div>

      <PdfShareModal pdfResult={pdfResult} onClose={() => setPdfResult(null)} />
    </>
  );
};
