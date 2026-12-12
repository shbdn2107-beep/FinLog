import type { FinanceState } from '../types/finance';
import { formatCompactID } from './format';
import { LS_KEYS, saveToIndexedDB } from './storage';

export type RecapPeriodKind = 'monthly' | 'yearly';

export interface RecapNotificationItem {
  id: string;
  kind: RecapPeriodKind;
  periodKey: string; // 'YYYY-MM' for monthly, 'YYYY' for yearly
  detectedAtISO: string;
  triggerReason: 'month_rollover' | 'year_rollover' | 'year_end_preview' | 'manual_preview';
  read: boolean;
}

export interface RecapTrackerState {
  lastMonthKey: string;
  lastYear: number;
  autoEnabled: boolean;
  notifications: RecapNotificationItem[];
  dismissedIds: string[];
}

export interface RecapCategorySlice {
  category: string;
  amount: number;
  pct: number;
  color: string;
}

export interface RecapChartPoint {
  label: string;
  income: number;
  expense: number;
  netWorth: number;
}

export interface RecapAchievementBadge {
  id: string;
  titleId: string;
  titleEn: string;
  detailId: string;
  detailEn: string;
  metricText: string;
  tone: 'emerald' | 'sky' | 'amber' | 'violet';
}

export interface PeriodAchievementRecap {
  kind: RecapPeriodKind;
  periodKey: string;
  periodLabelId: string;
  periodLabelEn: string;
  subtitleId: string;
  subtitleEn: string;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  savingsRatePct: number;
  budgetLimit: number;
  budgetAdherencePct: number;
  txCount: number;
  avgDailySpend: number;
  topCategories: RecapCategorySlice[];
  allCategories: RecapCategorySlice[];
  chartPoints: RecapChartPoint[];
  startNetWorth: number;
  endNetWorth: number;
  netWorthDelta: number;
  netWorthDeltaPct: number;
  goalsSavedTotal: number;
  goalsTargetTotal: number;
  goalsPct: number;
  completedGoalsCount: number;
  topGoalName: string;
  billsPaidCount: number;
  billsTotalCount: number;
  installmentsPaidMonthsTotal: number;
  installmentsTenorMonthsTotal: number;
  debtPaidTotal: number;
  achievements: RecapAchievementBadge[];
  hasData: boolean;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FALLBACK_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#14b8a6'];

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  if (m <= 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function formatPeriodLabel(
  kind: RecapPeriodKind,
  periodKey: string,
  lang: 'id' | 'en' = 'id'
): string {
  if (kind === 'yearly') {
    return lang === 'en' ? `Year ${periodKey}` : `Tahun ${periodKey}`;
  }
  const [yStr, mStr] = periodKey.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const names = lang === 'en' ? MONTH_NAMES_EN : MONTH_NAMES_ID;
  return `${names[mIdx]} ${yStr}`;
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function loadRecapTrackerSync(now = new Date()): RecapTrackerState {
  const currentMonthKey = getMonthKey(now);
  const currentYear = now.getFullYear();

  try {
    const raw = localStorage.getItem(LS_KEYS.recapTracker);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RecapTrackerState>;
      return {
        lastMonthKey: parsed.lastMonthKey || currentMonthKey,
        lastYear: typeof parsed.lastYear === 'number' ? parsed.lastYear : currentYear,
        autoEnabled: parsed.autoEnabled !== false,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        dismissedIds: Array.isArray(parsed.dismissedIds) ? parsed.dismissedIds : [],
      };
    }
  } catch {
    // ignore corrupted tracker
  }

  return {
    lastMonthKey: currentMonthKey,
    lastYear: currentYear,
    autoEnabled: true,
    notifications: [],
    dismissedIds: [],
  };
}

export function persistRecapTracker(tracker: RecapTrackerState): void {
  try {
    localStorage.setItem(LS_KEYS.recapTracker, JSON.stringify(tracker));
  } catch {
    // ignore
  }
  void saveToIndexedDB(LS_KEYS.recapTracker, tracker);
}

export function detectAndUpdatePeriodRollover(
  state: FinanceState,
  now = new Date()
): { tracker: RecapTrackerState; newAlertsDetected: boolean } {
  const currentMonthKey = getMonthKey(now);
  const currentYear = now.getFullYear();
  let hasStoredRaw = false;

  try {
    hasStoredRaw = Boolean(localStorage.getItem(LS_KEYS.recapTracker));
  } catch {
    hasStoredRaw = false;
  }

  const prevTracker = loadRecapTrackerSync(now);
  if (!prevTracker.autoEnabled) {
    return { tracker: prevTracker, newAlertsDetected: false };
  }

  const existingIds = new Set(prevTracker.notifications.map((n) => n.id));
  const dismissed = new Set(prevTracker.dismissedIds);
  const additions: RecapNotificationItem[] = [];
  const nowISO = now.toISOString();

  // 1. Genuine Month Change Detection
  if (hasStoredRaw && prevTracker.lastMonthKey && prevTracker.lastMonthKey !== currentMonthKey) {
    const id = `monthly:${prevTracker.lastMonthKey}`;
    if (!existingIds.has(id) && !dismissed.has(id)) {
      additions.push({
        id,
        kind: 'monthly',
        periodKey: prevTracker.lastMonthKey,
        detectedAtISO: nowISO,
        triggerReason: 'month_rollover',
        read: false,
      });
      existingIds.add(id);
    }
  }

  // 2. Genuine Year Change Detection
  if (hasStoredRaw && prevTracker.lastYear && currentYear > prevTracker.lastYear) {
    const prevYearKey = String(prevTracker.lastYear);
    const id = `yearly:${prevYearKey}`;
    if (!existingIds.has(id) && !dismissed.has(id)) {
      additions.push({
        id,
        kind: 'yearly',
        periodKey: prevYearKey,
        detectedAtISO: nowISO,
        triggerReason: 'year_rollover',
        read: false,
      });
      existingIds.add(id);
    }
  }

  // 3. First initialization with existing historical records:
  // Surface completed previous month recap & December year-end summary if workspace has records
  const workspaceHasHistory =
    state.transactions.length > 0 ||
    state.assets.length > 0 ||
    state.budgets.some((b) => (b.monthlyHistory || []).some((v) => v > 0));

  if (!hasStoredRaw && workspaceHasHistory) {
    const prevMonth = getPreviousMonthKey(currentMonthKey);
    const prevMonthId = `monthly:${prevMonth}`;
    if (!existingIds.has(prevMonthId) && !dismissed.has(prevMonthId)) {
      additions.push({
        id: prevMonthId,
        kind: 'monthly',
        periodKey: prevMonth,
        detectedAtISO: nowISO,
        triggerReason: 'month_rollover',
        read: false,
      });
      existingIds.add(prevMonthId);
    }

    // When in December (month index 11), surface Year-End Financial Recap notification automatically
    if (now.getMonth() === 11) {
      const yearId = `yearly:${currentYear}`;
      if (!existingIds.has(yearId) && !dismissed.has(yearId)) {
        additions.push({
          id: yearId,
          kind: 'yearly',
          periodKey: String(currentYear),
          detectedAtISO: nowISO,
          triggerReason: 'year_end_preview',
          read: false,
        });
        existingIds.add(yearId);
      }
    }
  }

  const nextTracker: RecapTrackerState = {
    ...prevTracker,
    lastMonthKey: currentMonthKey,
    lastYear: currentYear,
    notifications: [...additions, ...prevTracker.notifications].slice(0, 24),
  };

  if (!hasStoredRaw || additions.length > 0 || prevTracker.lastMonthKey !== currentMonthKey || prevTracker.lastYear !== currentYear) {
    persistRecapTracker(nextTracker);
  }

  return {
    tracker: nextTracker,
    newAlertsDetected: additions.length > 0,
  };
}

export function getAvailableRecapPeriods(
  state: FinanceState,
  now = new Date()
): { monthly: string[]; yearly: string[] } {
  const currentMonthKey = getMonthKey(now);
  const currentYear = now.getFullYear();

  const monthSet = new Set<string>();
  monthSet.add(currentMonthKey);
  monthSet.add(getPreviousMonthKey(currentMonthKey));

  state.transactions.forEach((t) => {
    if (t.dateISO && t.dateISO.length >= 7) {
      monthSet.add(t.dateISO.slice(0, 7));
    }
  });

  // Also include months up to current month from current year if budgets have history
  const hasMonthlyHist = state.budgets.some((b) => (b.monthlyHistory || []).some((v) => v > 0));
  if (hasMonthlyHist) {
    for (let m = 0; m <= now.getMonth(); m++) {
      monthSet.add(`${currentYear}-${String(m + 1).padStart(2, '0')}`);
    }
  }

  const yearSet = new Set<string>([String(currentYear)]);
  state.transactions.forEach((t) => {
    if (t.dateISO && t.dateISO.length >= 4) {
      yearSet.add(t.dateISO.slice(0, 4));
    }
  });
  if (now.getMonth() === 0) {
    yearSet.add(String(currentYear - 1));
  }

  return {
    monthly: Array.from(monthSet).sort((a, b) => b.localeCompare(a)),
    yearly: Array.from(yearSet).sort((a, b) => b.localeCompare(a)),
  };
}

function getNetWorthAtMonthIndex(state: FinanceState, monthIndex: number): number {
  const timeline = state.netWorthTimeline || [];
  if (timeline.length === 0) return 0;

  if (timeline.length === 12) {
    return timeline[Math.max(0, Math.min(11, monthIndex))]?.netWorth ?? 0;
  }

  const targetShort = MONTH_SHORT_ID[monthIndex];
  const matched = timeline.find(
    (pt) => pt.monthLabel.toLowerCase().startsWith(targetShort.toLowerCase())
  );
  if (matched) return matched.netWorth;

  if (monthIndex === 11) return timeline[timeline.length - 1]?.netWorth ?? 0;
  return timeline[0]?.netWorth ?? 0;
}

export function computePeriodRecap(
  state: FinanceState,
  kind: RecapPeriodKind,
  periodKey: string,
  now = new Date()
): PeriodAchievementRecap {
  const currentYear = now.getFullYear();
  const recurringMonthlyIncome = state.transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  // Common portfolio/goals/bills stats
  const goalsSavedTotal = state.goals.reduce((s, g) => s + g.savedAmount, 0);
  const goalsTargetTotal = state.goals.reduce((s, g) => s + g.targetAmount, 0);
  const goalsPct = goalsTargetTotal > 0 ? Math.min(100, Math.round((goalsSavedTotal / goalsTargetTotal) * 100)) : 0;
  const completedGoalsCount = state.goals.filter(
    (g) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount
  ).length;
  const sortedGoals = [...state.goals].sort((a, b) => b.savedAmount - a.savedAmount);
  const topGoalName = sortedGoals[0]?.name || '-';

  const billsTotalCount = state.bills.length;
  const billsPaidCount = state.bills.filter((b) => b.isPaid).length;

  const installments = state.installments || [];
  const installmentsPaidMonthsTotal = installments.reduce((s, i) => s + i.paidMonths, 0);
  const installmentsTenorMonthsTotal = installments.reduce((s, i) => s + i.tenorMonths, 0);

  const debtPaidTotal = (state.debtReceivables || [])
    .filter((d) => d.kind === 'debt')
    .reduce((s, d) => s + d.paidAmount, 0);

  if (kind === 'monthly') {
    const [yStr, mStr] = periodKey.split('-');
    const yearNum = Number(yStr) || currentYear;
    const monthIndex = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
    const days = getDaysInMonth(yearNum, monthIndex);

    const monthTxs = state.transactions.filter((t) => t.dateISO?.startsWith(periodKey));
    const monthExpenses = monthTxs.filter((t) => t.type === 'expense' && !t.excludeFromSpending);
    const monthIncomes = monthTxs.filter((t) => t.type === 'income');

    const catMap: Record<string, { amount: number; color: string }> = {};
    let totalExpense = 0;

    if (monthExpenses.length > 0) {
      monthExpenses.forEach((t) => {
        totalExpense += t.amount;
        const matchedBudget = state.budgets.find((b) => b.category === t.category);
        if (!catMap[t.category]) {
          catMap[t.category] = {
            amount: 0,
            color: matchedBudget?.color || FALLBACK_COLORS[Object.keys(catMap).length % FALLBACK_COLORS.length],
          };
        }
        catMap[t.category].amount += t.amount;
      });
    } else if (yearNum === currentYear) {
      // Fallback to budget monthlyHistory for prior months of the active year
      state.budgets.forEach((b, idx) => {
        const val = b.monthlyHistory?.[monthIndex] ?? 0;
        if (val > 0) {
          totalExpense += val;
          catMap[b.category] = {
            amount: val,
            color: b.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
          };
        }
      });
    }

    const totalIncome =
      monthIncomes.length > 0
        ? monthIncomes.reduce((s, t) => s + t.amount, 0)
        : totalExpense > 0
        ? recurringMonthlyIncome
        : 0;

    const netCashflow = totalIncome - totalExpense;
    const savingsRatePct = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

    const allCategories: RecapCategorySlice[] = Object.entries(catMap)
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([category, info]) => ({
        category,
        amount: info.amount,
        pct: totalExpense > 0 ? Math.round((info.amount / totalExpense) * 100) : 0,
        color: info.color,
      }));
    const topCategories: RecapCategorySlice[] = allCategories.slice(0, 5);

    // Weekly breakdown chart (4 weeks for the month)
    const weeklyIncome = [0, 0, 0, 0];
    const weeklyExpense = [0, 0, 0, 0];
    if (monthTxs.length > 0) {
      monthTxs.forEach((t) => {
        const day = Number(t.dateISO.slice(8, 10)) || 1;
        const w = Math.min(3, Math.floor((day - 1) / 8));
        if (t.type === 'income') weeklyIncome[w] += t.amount;
        else if (t.type === 'expense' && !t.excludeFromSpending) weeklyExpense[w] += t.amount;
      });
    } else if (totalExpense > 0 || totalIncome > 0) {
      weeklyIncome[0] = totalIncome;
      weeklyExpense[0] = Math.round(totalExpense * 0.24);
      weeklyExpense[1] = Math.round(totalExpense * 0.28);
      weeklyExpense[2] = Math.round(totalExpense * 0.23);
      weeklyExpense[3] = Math.max(0, totalExpense - weeklyExpense[0] - weeklyExpense[1] - weeklyExpense[2]);
    }

    const endNetWorth = getNetWorthAtMonthIndex(state, monthIndex);
    const startNetWorth =
      monthIndex > 0 ? getNetWorthAtMonthIndex(state, monthIndex - 1) : endNetWorth;
    const netWorthDelta = endNetWorth - startNetWorth;
    const netWorthDeltaPct =
      startNetWorth > 0 ? Math.round((netWorthDelta / startNetWorth) * 1000) / 10 : 0;

    const chartPoints: RecapChartPoint[] = [0, 1, 2, 3].map((idx) => ({
      label: `M${idx + 1}`,
      income: weeklyIncome[idx],
      expense: weeklyExpense[idx],
      netWorth: Math.round(startNetWorth + (netWorthDelta * (idx + 1)) / 4),
    }));

    const budgetLimit = state.totalBudget || 0;
    const budgetAdherencePct = budgetLimit > 0 ? Math.round((totalExpense / budgetLimit) * 100) : 0;
    const txCount = monthTxs.length > 0 ? monthTxs.length : totalExpense > 0 ? topCategories.length * 3 : 0;
    const avgDailySpend = Math.round(totalExpense / days);

    const hasData =
      totalIncome > 0 || totalExpense > 0 || endNetWorth > 0 || goalsSavedTotal > 0;

    const achievements = buildAchievements({
      kind: 'monthly',
      totalIncome,
      totalExpense,
      netCashflow,
      savingsRatePct,
      budgetLimit,
      budgetAdherencePct,
      netWorthDelta,
      netWorthDeltaPct,
      goalsPct,
      goalsSavedTotal,
      billsPaidCount,
      billsTotalCount,
      debtPaidTotal,
    });

    return {
      kind: 'monthly',
      periodKey,
      periodLabelId: `${MONTH_NAMES_ID[monthIndex]} ${yearNum}`,
      periodLabelEn: `${MONTH_NAMES_EN[monthIndex]} ${yearNum}`,
      subtitleId: `Rekap Pencapaian Bulanan · ${MONTH_SHORT_ID[monthIndex]} ${yearNum}`,
      subtitleEn: `Monthly Achievement Recap · ${MONTH_SHORT_EN[monthIndex]} ${yearNum}`,
      totalIncome,
      totalExpense,
      netCashflow,
      savingsRatePct,
      budgetLimit,
      budgetAdherencePct,
      txCount,
      avgDailySpend,
      topCategories,
      allCategories,
      chartPoints,
      startNetWorth,
      endNetWorth,
      netWorthDelta,
      netWorthDeltaPct,
      goalsSavedTotal,
      goalsTargetTotal,
      goalsPct,
      completedGoalsCount,
      topGoalName,
      billsPaidCount,
      billsTotalCount,
      installmentsPaidMonthsTotal,
      installmentsTenorMonthsTotal,
      debtPaidTotal,
      achievements,
      hasData,
    };
  }

  // YEARLY RECAP ('YYYY')
  const yearNum = Number(periodKey) || currentYear;
  const yearTxs = state.transactions.filter((t) => t.dateISO?.startsWith(periodKey));

  const catTotals: Record<string, { amount: number; color: string }> = {};
  const monthlyExpenseArr = Array(12).fill(0) as number[];
  const monthlyIncomeArr = Array(12).fill(0) as number[];

  // Aggregate transactions matching this year per month
  yearTxs.forEach((t) => {
    const mIdx = Math.max(0, Math.min(11, (Number(t.dateISO.slice(5, 7)) || 1) - 1));
    if (t.type === 'income') {
      monthlyIncomeArr[mIdx] += t.amount;
    } else if (t.type === 'expense' && !t.excludeFromSpending) {
      monthlyExpenseArr[mIdx] += t.amount;
      const matchedBudget = state.budgets.find((b) => b.category === t.category);
      if (!catTotals[t.category]) {
        catTotals[t.category] = {
          amount: 0,
          color: matchedBudget?.color || FALLBACK_COLORS[Object.keys(catTotals).length % FALLBACK_COLORS.length],
        };
      }
      catTotals[t.category].amount += t.amount;
    }
  });

  // Incorporate budgets monthlyHistory if year matches active dataset
  if (yearNum === currentYear && state.budgets.length > 0) {
    state.budgets.forEach((b, bIdx) => {
      const hist = b.monthlyHistory || [];
      let budgetYearSum = 0;
      for (let m = 0; m < 12; m++) {
        const histVal = hist[m] ?? 0;
        if (histVal > 0 && monthlyExpenseArr[m] === 0) {
          monthlyExpenseArr[m] += histVal;
        }
        budgetYearSum += histVal;
      }
      if (budgetYearSum > 0 && !catTotals[b.category]) {
        catTotals[b.category] = {
          amount: budgetYearSum,
          color: b.color || FALLBACK_COLORS[bIdx % FALLBACK_COLORS.length],
        };
      }
    });
  }

  // Fill recurring monthly income for months with verified budget activity when no individual tx logged
  for (let m = 0; m < 12; m++) {
    if (monthlyIncomeArr[m] === 0 && monthlyExpenseArr[m] > 0 && recurringMonthlyIncome > 0) {
      monthlyIncomeArr[m] = recurringMonthlyIncome;
    }
  }

  const totalExpense = monthlyExpenseArr.reduce((s, v) => s + v, 0);
  const totalIncome = monthlyIncomeArr.reduce((s, v) => s + v, 0);
  const netCashflow = totalIncome - totalExpense;
  const savingsRatePct = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  // Rebuild top categories cleanly from catTotals (or budget sums if transactions were partial)
  if (yearNum === currentYear && state.budgets.length > 0) {
    state.budgets.forEach((b, bIdx) => {
      const histSum = (b.monthlyHistory || []).reduce((s, v) => s + v, 0);
      if (histSum > (catTotals[b.category]?.amount || 0)) {
        catTotals[b.category] = {
          amount: histSum,
          color: b.color || FALLBACK_COLORS[bIdx % FALLBACK_COLORS.length],
        };
      }
    });
  }

  const catSumTotal = Object.values(catTotals).reduce((s, c) => s + c.amount, 0) || totalExpense;
  const allCategories: RecapCategorySlice[] = Object.entries(catTotals)
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, info]) => ({
      category,
      amount: info.amount,
      pct: catSumTotal > 0 ? Math.round((info.amount / catSumTotal) * 100) : 0,
      color: info.color,
    }));
  const topCategories: RecapCategorySlice[] = allCategories.slice(0, 5);

  const chartPoints: RecapChartPoint[] = Array.from({ length: 12 }, (_, mIdx) => ({
    label: MONTH_SHORT_ID[mIdx],
    income: monthlyIncomeArr[mIdx],
    expense: monthlyExpenseArr[mIdx],
    netWorth: getNetWorthAtMonthIndex(state, mIdx),
  }));

  const timeline = state.netWorthTimeline || [];
  const startNetWorth = timeline.length > 0 ? timeline[0].netWorth : 0;
  const endNetWorth = timeline.length > 0 ? timeline[timeline.length - 1].netWorth : 0;
  const netWorthDelta = endNetWorth - startNetWorth;
  const netWorthDeltaPct =
    startNetWorth > 0 ? Math.round((netWorthDelta / startNetWorth) * 1000) / 10 : 0;

  const activeMonthsCount = Math.max(
    1,
    monthlyExpenseArr.filter((v) => v > 0).length
  );
  const budgetLimit = (state.totalBudget || 0) * activeMonthsCount;
  const budgetAdherencePct = budgetLimit > 0 ? Math.round((totalExpense / budgetLimit) * 100) : 0;
  const avgDailySpend = Math.round(totalExpense / (activeMonthsCount * 30));
  const txCount = Math.max(yearTxs.length, activeMonthsCount * Math.max(1, topCategories.length * 3));

  const hasData =
    totalIncome > 0 || totalExpense > 0 || endNetWorth > 0 || goalsSavedTotal > 0;

  const achievements = buildAchievements({
    kind: 'yearly',
    totalIncome,
    totalExpense,
    netCashflow,
    savingsRatePct,
    budgetLimit,
    budgetAdherencePct,
    netWorthDelta,
    netWorthDeltaPct,
    goalsPct,
    goalsSavedTotal,
    billsPaidCount,
    billsTotalCount,
    debtPaidTotal,
  });

  return {
    kind: 'yearly',
    periodKey,
    periodLabelId: `Kilas Keuangan ${yearNum}`,
    periodLabelEn: `${yearNum} Year in Review`,
    subtitleId: `Rekap Pencapaian Tahunan · Jan – Des ${yearNum}`,
    subtitleEn: `Annual Financial Achievements · Jan – Dec ${yearNum}`,
    totalIncome,
    totalExpense,
    netCashflow,
    savingsRatePct,
    budgetLimit,
    budgetAdherencePct,
    txCount: hasData ? txCount : 0,
    avgDailySpend,
    topCategories,
    allCategories,
    chartPoints,
    startNetWorth,
    endNetWorth,
    netWorthDelta,
    netWorthDeltaPct,
    goalsSavedTotal,
    goalsTargetTotal,
    goalsPct,
    completedGoalsCount,
    topGoalName,
    billsPaidCount,
    billsTotalCount,
    installmentsPaidMonthsTotal,
    installmentsTenorMonthsTotal,
    debtPaidTotal,
    achievements,
    hasData,
  };
}

function buildAchievements(input: {
  kind: RecapPeriodKind;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  savingsRatePct: number;
  budgetLimit: number;
  budgetAdherencePct: number;
  netWorthDelta: number;
  netWorthDeltaPct: number;
  goalsPct: number;
  goalsSavedTotal: number;
  billsPaidCount: number;
  billsTotalCount: number;
  debtPaidTotal: number;
}): RecapAchievementBadge[] {
  const badges: RecapAchievementBadge[] = [];

  if (input.totalIncome > 0) {
    badges.push({
      id: 'cashflow',
      titleId: input.netCashflow >= 0 ? 'Arus Kas Surplus' : 'Arus Kas Defisit',
      titleEn: input.netCashflow >= 0 ? 'Cashflow Surplus' : 'Cashflow Deficit',
      detailId:
        input.savingsRatePct >= 20
          ? `Rasio tabungan ${input.savingsRatePct}% tergolong sehat.`
          : `Selisih pemasukan dan pengeluaran periode ini.`,
      detailEn:
        input.savingsRatePct >= 20
          ? `Healthy ${input.savingsRatePct}% savings rate achieved.`
          : `Net income minus expenses for this period.`,
      metricText: `${input.netCashflow >= 0 ? '+' : '-'}${formatCompactID(Math.abs(input.netCashflow))}`,
      tone: input.netCashflow >= 0 ? 'emerald' : 'amber',
    });
  }

  if (input.netWorthDelta !== 0) {
    badges.push({
      id: 'networth',
      titleId: input.kind === 'yearly' ? 'Pertumbuhan Kekayaan' : 'Kenaikan Kekayaan Bersih',
      titleEn: input.kind === 'yearly' ? 'Annual Net Worth Growth' : 'Monthly Net Worth Gain',
      detailId: `Naik ${input.netWorthDeltaPct >= 0 ? '+' : ''}${input.netWorthDeltaPct}% dibanding awal periode.`,
      detailEn: `Changed ${input.netWorthDeltaPct >= 0 ? '+' : ''}${input.netWorthDeltaPct}% from period start.`,
      metricText: `${input.netWorthDelta >= 0 ? '+' : '-'}${formatCompactID(Math.abs(input.netWorthDelta))}`,
      tone: 'sky',
    });
  }

  if (input.budgetLimit > 0 && input.totalExpense > 0) {
    const withinBudget = input.budgetAdherencePct <= 100;
    badges.push({
      id: 'budget',
      titleId: withinBudget ? 'Disiplin Anggaran' : 'Evaluasi Anggaran',
      titleEn: withinBudget ? 'On-Budget Discipline' : 'Budget Exceeded',
      detailId: withinBudget
        ? `Pengeluaran terjaga di ${input.budgetAdherencePct}% dari pagu.`
        : `Pengeluaran mencapai ${input.budgetAdherencePct}% dari pagu.`,
      detailEn: withinBudget
        ? `Spending stayed at ${input.budgetAdherencePct}% of budget limit.`
        : `Spending reached ${input.budgetAdherencePct}% of budget limit.`,
      metricText: `${input.budgetAdherencePct}%`,
      tone: withinBudget ? 'emerald' : 'amber',
    });
  }

  if (input.goalsSavedTotal > 0 || input.billsTotalCount > 0 || input.debtPaidTotal > 0) {
    badges.push({
      id: 'goals_debt',
      titleId: 'Target & Kewajiban',
      titleEn: 'Goals & Obligations',
      detailId: `Kantung tercapai ${input.goalsPct}% · ${input.billsPaidCount}/${input.billsTotalCount} tagihan lunas.`,
      detailEn: `Goals funded ${input.goalsPct}% · ${input.billsPaidCount}/${input.billsTotalCount} bills paid.`,
      metricText: `${input.goalsPct}%`,
      tone: 'violet',
    });
  }

  return badges;
}
