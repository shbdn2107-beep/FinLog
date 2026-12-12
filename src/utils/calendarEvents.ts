import type { FinanceState } from '../types/finance';

export type CalendarEventKind =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'bill'
  | 'installment'
  | 'debt'
  | 'receivable'
  | 'goal';

export type CalendarEventStatus = 'history' | 'paid' | 'due' | 'planned';

export interface CalendarEventItem {
  id: string;
  dateISO: string; // YYYY-MM-DD
  day: number;
  kind: CalendarEventKind;
  status: CalendarEventStatus;
  title: string;
  subtitle: string;
  amount: number;
  isOutflow: boolean;
  refId?: string;
}

export interface MonthCalendarSummary {
  year: number;
  monthIndex: number; // 0..11
  daysInMonth: number;
  startWeekday: number; // 0 (Sun) .. 6 (Sat)
  events: CalendarEventItem[];
  eventsByDay: Record<number, CalendarEventItem[]>;
  totalIncome: number;
  totalOutflow: number;
  billsCount: number;
  plannedCount: number;
  historyCount: number;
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

export const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MONTH_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getMonthName(monthIndex: number, lang: 'id' | 'en' = 'id'): string {
  const safe = Math.max(0, Math.min(11, monthIndex));
  return lang === 'en' ? MONTH_NAMES_EN[safe] : MONTH_NAMES_ID[safe];
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function compareYearMonth(
  year: number,
  monthIndex: number,
  refDate = new Date()
): 'past' | 'current' | 'future' {
  const refY = refDate.getFullYear();
  const refM = refDate.getMonth();
  if (year < refY || (year === refY && monthIndex < refM)) return 'past';
  if (year === refY && monthIndex === refM) return 'current';
  return 'future';
}

export function getMonthCalendarSummary(
  state: FinanceState,
  year: number,
  monthIndex: number,
  options?: {
    onlyBillsAndPlans?: boolean;
    refDate?: Date;
  }
): MonthCalendarSummary {
  const refDate = options?.refDate || new Date();
  const onlyBillsAndPlans = options?.onlyBillsAndPlans ?? false;
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const startWeekday = new Date(year, monthIndex, 1).getDay();
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const periodRel = compareYearMonth(year, monthIndex, refDate);
  const todayDay = periodRel === 'current' ? refDate.getDate() : periodRel === 'past' ? 32 : 0;

  const events: CalendarEventItem[] = [];
  const seenKeys = new Set<string>();

  const pushEvent = (ev: CalendarEventItem) => {
    const dedup = `${ev.kind}:${ev.dateISO}:${ev.title}:${ev.amount}`;
    if (seenKeys.has(dedup)) return;
    seenKeys.add(dedup);
    events.push(ev);
  };

  if (!onlyBillsAndPlans) {
    // 1. Direct Transactions matching YYYY-MM
    state.transactions.forEach((tx) => {
      if (!tx.dateISO?.startsWith(monthPrefix)) return;
      const day = Math.max(1, Math.min(daysInMonth, Number(tx.dateISO.slice(8, 10)) || 1));
      const kind: CalendarEventKind =
        tx.type === 'income' ? 'income' : tx.type === 'transfer' ? 'transfer' : 'expense';
      pushEvent({
        id: `cal_tx_${tx.id}`,
        dateISO: tx.dateISO,
        day,
        kind,
        status: periodRel === 'future' ? 'planned' : 'history',
        title: tx.title,
        subtitle: `${tx.category} · ${tx.cardName}`,
        amount: tx.amount,
        isOutflow: tx.type === 'expense',
        refId: tx.id,
      });
    });

    // 2. Historical logs on cards, goals, debts for prior/current months
    state.goals.forEach((goal) => {
      (goal.history || []).forEach((h) => {
        if (!h.dateISO?.startsWith(monthPrefix)) return;
        const day = Math.max(1, Math.min(daysInMonth, Number(h.dateISO.slice(8, 10)) || 1));
        pushEvent({
          id: `cal_gh_${goal.id}_${h.id}`,
          dateISO: h.dateISO,
          day,
          kind: 'goal',
          status: 'history',
          title: `${goal.name} · ${h.title}`,
          subtitle: 'Setoran Kantung & Goals',
          amount: h.amount,
          isOutflow: false,
          refId: goal.id,
        });
      });

      // Goal target completion date (great for future year/month planning!)
      if (goal.targetDateISO?.startsWith(monthPrefix)) {
        const day = Math.max(
          1,
          Math.min(daysInMonth, Number(goal.targetDateISO.slice(8, 10)) || 1)
        );
        pushEvent({
          id: `cal_gtarget_${goal.id}`,
          dateISO: goal.targetDateISO,
          day,
          kind: 'goal',
          status: goal.savedAmount >= goal.targetAmount ? 'paid' : 'planned',
          title: `Target: ${goal.name}`,
          subtitle: `Target dana ${goal.targetDateLabel}`,
          amount: goal.targetAmount,
          isOutflow: false,
          refId: goal.id,
        });
      }
    });
  }

  // 3. Recurring Bills (monthly + yearly matching dueMonth)
  state.bills.forEach((bill) => {
    const matchesMonth =
      bill.frequency === 'monthly' ||
      (bill.frequency === 'yearly' && (bill.dueMonth || 12) === monthIndex + 1);
    if (!matchesMonth) return;

    const day = Math.max(1, Math.min(daysInMonth, bill.dueDay || 1));
    const dateISO = toISODate(year, monthIndex, day);

    // Check if there is an explicit payment history entry in this month
    const matchedHistory = (bill.history || []).find((h) => h.dateISO?.startsWith(monthPrefix));

    let status: CalendarEventStatus = 'planned';
    if (periodRel === 'past') {
      status = matchedHistory ? 'paid' : 'history';
    } else if (periodRel === 'current') {
      status = bill.isPaid ? 'paid' : day < todayDay ? 'due' : 'due';
    } else {
      status = 'planned';
    }

    pushEvent({
      id: `cal_bill_${bill.id}_${monthPrefix}`,
      dateISO,
      day,
      kind: 'bill',
      status,
      title: bill.name,
      subtitle: `${bill.category} · ${bill.autoDebit ? 'Auto-debit' : bill.cardName}`,
      amount: matchedHistory ? matchedHistory.amount : bill.amount,
      isOutflow: true,
      refId: bill.id,
    });
  });

  // 4. Installment Schedules across past, current & future months!
  (state.installments || []).forEach((inst) => {
    const startParts = (inst.startDateISO || '2026-01-01').split('-');
    const startY = Number(startParts[0]) || year;
    const startM = Math.max(0, Math.min(11, (Number(startParts[1]) || 1) - 1));
    const offset = (year - startY) * 12 + (monthIndex - startM);

    if (offset >= 0 && offset < inst.tenorMonths) {
      const ke = offset + 1;
      const day = Math.max(1, Math.min(daysInMonth, inst.dueDay || 1));
      const dateISO = toISODate(year, monthIndex, day);
      const isPaidSeq = ke <= inst.paidMonths;

      const status: CalendarEventStatus = isPaidSeq
        ? 'paid'
        : periodRel === 'future'
        ? 'planned'
        : 'due';

      pushEvent({
        id: `cal_inst_${inst.id}_${ke}`,
        dateISO,
        day,
        kind: 'installment',
        status,
        title: `${inst.title} (#${ke}/${inst.tenorMonths})`,
        subtitle: `Cicilan ${inst.provider}`,
        amount: inst.monthlyAmount,
        isOutflow: true,
        refId: inst.id,
      });
    }
  });

  // 5. Debt & Receivable Due Dates + Payment History
  if (!onlyBillsAndPlans) {
    (state.debtReceivables || []).forEach((dr) => {
      if (dr.dueDateISO?.startsWith(monthPrefix)) {
        const day = Math.max(1, Math.min(daysInMonth, Number(dr.dueDateISO.slice(8, 10)) || 1));
        const remaining = Math.max(0, dr.totalAmount - dr.paidAmount);
        pushEvent({
          id: `cal_dr_due_${dr.id}`,
          dateISO: dr.dueDateISO,
          day,
          kind: dr.kind === 'debt' ? 'debt' : 'receivable',
          status: dr.status === 'settled' || remaining === 0 ? 'paid' : periodRel === 'future' ? 'planned' : 'due',
          title: `${dr.kind === 'debt' ? 'Jatuh Tempo Utang' : 'Tagih Piutang'}: ${dr.personOrEntity}`,
          subtitle: dr.title,
          amount: remaining > 0 ? remaining : dr.totalAmount,
          isOutflow: dr.kind === 'debt',
          refId: dr.id,
        });
      }

      (dr.history || []).forEach((h) => {
        if (!h.dateISO?.startsWith(monthPrefix)) return;
        const day = Math.max(1, Math.min(daysInMonth, Number(h.dateISO.slice(8, 10)) || 1));
        pushEvent({
          id: `cal_drh_${dr.id}_${h.id}`,
          dateISO: h.dateISO,
          day,
          kind: dr.kind === 'debt' ? 'debt' : 'receivable',
          status: 'history',
          title: `${dr.personOrEntity} · ${h.title}`,
          subtitle: dr.title,
          amount: h.amount,
          isOutflow: h.kind === 'out',
          refId: dr.id,
        });
      });
    });

    // Future monthly salary projection if user inspects future months in an active workspace with recurring income
    if (periodRel === 'future') {
      const salaryTx = state.transactions.find((t) => t.type === 'income');
      if (salaryTx && salaryTx.amount > 0) {
        const day = Math.max(1, Math.min(daysInMonth, Number(salaryTx.dateISO.slice(8, 10)) || 1));
        pushEvent({
          id: `cal_proj_inc_${monthPrefix}`,
          dateISO: toISODate(year, monthIndex, day),
          day,
          kind: 'income',
          status: 'planned',
          title: `Estimasi ${salaryTx.title}`,
          subtitle: `Proyeksi pemasukan rutin · ${salaryTx.cardName}`,
          amount: salaryTx.amount,
          isOutflow: false,
        });
      }
    }
  }

  // Fallback historical spending summary if past month has budget monthlyHistory but no direct txs
  if (!onlyBillsAndPlans && periodRel === 'past') {
    const hasExpenseEvents = events.some((e) => e.kind === 'expense');
    if (!hasExpenseEvents && year === refDate.getFullYear()) {
      const budgetSum = state.budgets.reduce(
        (s, b) => s + (b.monthlyHistory?.[monthIndex] ?? 0),
        0
      );
      if (budgetSum > 0) {
        pushEvent({
          id: `cal_hist_budget_${monthPrefix}`,
          dateISO: toISODate(year, monthIndex, Math.min(28, daysInMonth)),
          day: Math.min(28, daysInMonth),
          kind: 'expense',
          status: 'history',
          title: `Rekap Pengeluaran ${getMonthName(monthIndex, 'id')}`,
          subtitle: 'Akumulasi riwayat anggaran bulanan',
          amount: budgetSum,
          isOutflow: true,
        });
      }
    }
  }

  // Organize by day
  const eventsByDay: Record<number, CalendarEventItem[]> = {};
  let totalIncome = 0;
  let totalOutflow = 0;
  let billsCount = 0;
  let plannedCount = 0;
  let historyCount = 0;

  events.sort((a, b) => a.day - b.day);
  events.forEach((ev) => {
    if (!eventsByDay[ev.day]) eventsByDay[ev.day] = [];
    eventsByDay[ev.day].push(ev);

    if (ev.kind === 'income' || ev.kind === 'receivable' || (ev.kind === 'goal' && ev.status === 'history')) {
      totalIncome += ev.amount;
    } else if (ev.isOutflow) {
      totalOutflow += ev.amount;
    }

    if (ev.kind === 'bill' || ev.kind === 'installment') billsCount += 1;
    if (ev.status === 'planned') plannedCount += 1;
    if (ev.status === 'history' || ev.status === 'paid') historyCount += 1;
  });

  return {
    year,
    monthIndex,
    daysInMonth,
    startWeekday,
    events,
    eventsByDay,
    totalIncome,
    totalOutflow,
    billsCount,
    plannedCount,
    historyCount,
  };
}
