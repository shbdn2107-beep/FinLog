export type CurrencyCode = 'IDR' | 'USD' | 'SGD' | 'JPY';

export type ModulePage =
  | 'overview'
  | 'wallet'
  | 'paylater'
  | 'spending'
  | 'budget'
  | 'bills'
  | 'assets'
  | 'portfolio'
  | 'goals'
  | 'settings';

export type CardType = 'paylater' | 'debit' | 'other';

export type CardColorTheme =
  | 'bca-black'
  | 'dbs-fresh'
  | 'danamon'
  | 'ocbc-gold'
  | 'bri-dark'
  | 'mandiri-bonvoy'
  | 'mandiri-platinum'
  | 'krom-blue'
  | 'bca-prioritas'
  | 'cash-slate'
  | 'spay-orange'
  | 'gopay-teal'
  | 'kredivo-cobalt'
  | 'crimson-velvet'
  | 'emerald-luxe'
  | 'violet-dusk'
  | 'rose-quartz';

export interface HistoryLogEntry {
  id: string;
  dateISO: string;
  title: string;
  amount: number;
  kind: 'in' | 'out' | 'info';
  note?: string;
  cardName?: string;
}

export interface CardAccount {
  id: string;
  name: string;
  bank: string;
  type: CardType;
  balance: number; // for paylater: remaining available limit; for debit/other: balance
  usedAmount?: number;
  limitAmount: number;
  startOfMonthBalance: number;
  moneyIn: number;
  usedThisMonth: number;
  currency: CurrencyCode;
  themeVariant: CardColorTheme;
  dueDay?: number;
  openedDateISO?: string;
  interestRate?: number;
  taxRate?: number;
  monthlyFee?: number;
  notes?: string;
  history?: HistoryLogEntry[];
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface TransactionItem {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: string;
  subcategory?: string;
  cardId?: string;
  cardName: string;
  dateISO: string; // YYYY-MM-DD
  timeLabel?: string;
  status: 'billed' | 'unbilled';
  source: 'MANUAL' | 'CHAT' | 'RECEIPT' | 'SCREENSHOT' | 'BILL' | 'PAYLATER';
  cashback?: number;
  pointsEarned?: number;
  adminFee?: number;
  reimbursed?: boolean;
  excludeFromSpending?: boolean;
  repeat?: string;
  tags?: string[];
  notes?: string;
}

export interface BillItem {
  id: string;
  name: string;
  provider?: string;
  category: string;
  amount: number;
  dueDay: number;
  dueMonth?: number;
  frequency: 'monthly' | 'yearly';
  isPaid: boolean;
  autoDebit: boolean;
  platform: string;
  cardId?: string;
  cardName: string;
  colorTheme: 'emerald' | 'sky' | 'crimson' | 'slate' | 'violet' | 'amber' | 'teal';
  shortBadge: string;
  priceAlertOldAmount?: number;
  notes?: string;
  history?: HistoryLogEntry[];
}

export interface SubcategoryBudget {
  name: string;
  icon: string;
  limit: number;
}

export interface BudgetCategoryItem {
  id: string;
  category: string;
  icon: string;
  color: string;
  spent: number;
  monthlyLimit: number;
  rollOver: boolean;
  carryOverspending: boolean;
  subcategories: SubcategoryBudget[];
  monthlyHistory: number[]; // 12 months J-D
}

export interface GoalItem {
  id: string;
  kind?: 'pocket' | 'goal';
  name: string;
  subtitle: string;
  savedAmount: number;
  targetAmount: number;
  monthlyPlan: number;
  addedThisMonth: number;
  targetDateLabel: string;
  targetDateISO?: string;
  createdDateISO?: string;
  colorTheme: 'emerald' | 'rose' | 'amber' | 'violet' | 'sky' | 'obsidian' | 'teal';
  linkedAssetsCount: number;
  notes?: string;
  history?: HistoryLogEntry[];
}

export interface AssetItem {
  id: string;
  name: string;
  group: 'currency' | 'property' | 'vehicle' | 'portfolio';
  currencyCode: CurrencyCode;
  nativeAmount: number;
  valueIdr: number;
  investedIdr?: number;
  realizedGainIdr?: number;
  holdingsCount?: number;
  closedCount?: number;
  subtitle?: string;
  acquiredDateISO?: string;
  colorTheme: 'obsidian' | 'emerald' | 'terracotta' | 'cobalt' | 'indigo' | 'amber' | 'sky' | 'rose';
  notes?: string;
  history?: HistoryLogEntry[];
}

export interface InstallmentPlan {
  id: string;
  title: string;
  provider: string; // e.g. SPayLater, Kredivo, GoPay Later, BCA PayLater
  cardId?: string;
  totalAmount: number;
  monthlyAmount: number;
  tenorMonths: number;
  paidMonths: number;
  interestRatePct: number;
  startDateISO: string;
  dueDay: number;
  colorTheme: CardColorTheme;
  notes?: string;
  history: HistoryLogEntry[];
}

export interface SplitBillParticipant {
  id: string;
  name: string;
  amount: number;
  isPaid: boolean;
  paidDateISO?: string;
}

export interface SplitBillItem {
  id: string;
  title: string;
  merchant: string;
  totalAmount: number;
  myShare: number;
  dateISO: string;
  cardName: string;
  colorTheme: CardColorTheme;
  participants: SplitBillParticipant[];
  notes?: string;
  history: HistoryLogEntry[];
}

export interface DebtReceivableItem {
  id: string;
  kind: 'debt' | 'receivable'; // debt = Utang (kita berutang), receivable = Piutang (orang berutang ke kita)
  personOrEntity: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  dateISO: string;
  dueDateISO: string;
  cardName?: string;
  colorTheme: CardColorTheme;
  status: 'active' | 'settled';
  notes?: string;
  history: HistoryLogEntry[];
}

export interface DebtItem {
  id: string;
  name: string;
  lender?: string;
  remainingAmount: number;
  monthlyPayment: number;
}

export interface NetWorthSnapshot {
  monthLabel: string;
  assets: number;
  debts: number;
  netWorth: number;
  note?: string;
}

export type OverviewTileKey =
  | 'trend'
  | 'topCategory'
  | 'budget'
  | 'moneyFlow'
  | 'savingsRate'
  | 'forecast'
  | 'upcoming'
  | 'cardBills'
  | 'subscriptions'
  | 'toReview'
  | 'netWorth'
  | 'cashDebit'
  | 'portfolio'
  | 'debtPayoff'
  | 'goals';

export interface OverviewTileConfig {
  key: OverviewTileKey;
  label: string;
  section: 'thisMonth' | 'comingUp' | 'yourMoney';
  enabled: boolean;
}

export type InsightStoryId =
  | 'netWorth'
  | 'moneyFlow'
  | 'trend'
  | 'forecast'
  | 'savingsRate'
  | 'debtPayoff'
  | 'portfolio'
  | 'cashDebit'
  | 'goals';

export interface FinanceState {
  cards: CardAccount[];
  transactions: TransactionItem[];
  bills: BillItem[];
  budgets: BudgetCategoryItem[];
  goals: GoalItem[];
  assets: AssetItem[];
  debts: DebtItem[];
  installments: InstallmentPlan[];
  splitBills: SplitBillItem[];
  debtReceivables: DebtReceivableItem[];
  netWorthTimeline: NetWorthSnapshot[];
  totalBudget: number;
  repeatBudgetMonthly: boolean;
  mainCurrency: CurrencyCode;
  startPage: ModulePage;
  overviewTiles: OverviewTileConfig[];
  incomeCategories: string[];
  expenseCategories: string[];
  assetCategories: string[];
  billChangeAlertsDismissed: string[];
}

export type WorkspaceCategory = 'personal' | 'family' | 'business';

export type WorkspaceAccentColor = 'sky' | 'emerald' | 'indigo' | 'violet' | 'amber' | 'rose';

export interface FamilyMemberItem {
  id: string;
  name: string;
  role: string;
  monthlyTarget: number;
  contributedThisMonth: number;
}

export interface WorkspaceAccount {
  id: string;
  name: string;
  category: WorkspaceCategory;
  accentColor: WorkspaceAccentColor;
  description?: string;
  createdAtISO: string;
  // Category-specific metadata
  personalFocus?: 'cashflow' | 'saving' | 'paylater';
  members?: FamilyMemberItem[];
  businessName?: string;
  businessTaxId?: string;
  invoicePrefix?: string;
  state: FinanceState;
}

