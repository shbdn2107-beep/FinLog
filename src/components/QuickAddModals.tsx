import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  Briefcase,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  HandCoins,
  Layers,
  MessageSquare,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  BillItem,
  CardAccount,
  CardColorTheme,
  CardType,
  CurrencyCode,
  DebtReceivableItem,
  GoalItem,
  InstallmentPlan,
  SplitBillItem,
  SplitBillParticipant,
  TransactionItem,
} from '../types/finance';
import { CURRENCY_RATES_TO_IDR, formatNumberID } from '../utils/format';
import {
  BankProviderLogo,
  BillProviderIcon,
  CARD_COLOR_PRESETS,
  SELECTABLE_CARD_COLORS,
} from './BrandIcons';

export type ActiveModalType =
  | null
  | 'quickMenu'
  | 'addTx'
  | 'editTx'
  | 'chatAI'
  | 'scanAI'
  | 'addCash'
  | 'addCard'
  | 'editCard'
  | 'addBill'
  | 'editBill'
  | 'addAsset'
  | 'editAsset'
  | 'addGoal'
  | 'editGoal'
  | 'addInstallment'
  | 'editInstallment'
  | 'addSplitBill'
  | 'editSplitBill'
  | 'addDebtReceivable'
  | 'editDebtReceivable';

interface QuickAddModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
  onOpenModal: (type: ActiveModalType) => void;
  cards: CardAccount[];
  expenseCategories: string[];
  incomeCategories: string[];
  prefillTx?: Partial<TransactionItem> | null;
  editingTx?: TransactionItem | null;
  editingCard?: CardAccount | null;
  editingBill?: BillItem | null;
  editingAsset?: AssetItem | null;
  editingGoal?: GoalItem | null;
  editingInstallment?: InstallmentPlan | null;
  editingSplitBill?: SplitBillItem | null;
  editingDebtReceivable?: DebtReceivableItem | null;
  onSaveTransaction: (tx: Omit<TransactionItem, 'id'>, existingId?: string) => void;
  onSaveCard: (card: Omit<CardAccount, 'id'>, existingId?: string) => void;
  onSaveBill: (bill: Omit<BillItem, 'id'>, existingId?: string) => void;
  onSaveAsset: (asset: Omit<AssetItem, 'id'>, existingId?: string) => void;
  onSaveGoal: (goal: Omit<GoalItem, 'id'>, existingId?: string) => void;
  onSaveInstallment: (item: Omit<InstallmentPlan, 'id'>, existingId?: string) => void;
  onSaveSplitBill: (item: Omit<SplitBillItem, 'id'>, existingId?: string) => void;
  onSaveDebtReceivable: (item: Omit<DebtReceivableItem, 'id'>, existingId?: string) => void;
  onAddCategory: (kind: 'expense' | 'income', name: string) => void;
}

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatMonthYearLabel(iso: string): string {
  const parts = iso.split('-');
  if (parts.length < 2) return iso;
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${MONTH_SHORT_ID[monthIdx]} ${year}`;
}

function CardColorSwatches({
  value,
  onChange,
}: {
  value: CardColorTheme;
  onChange: (next: CardColorTheme) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="font-semibold text-zinc-600 dark:text-zinc-300">Desain Warna Kartu</span>
        <span className="font-bold text-zinc-900 dark:text-white">
          {CARD_COLOR_PRESETS[value]?.label || 'Pilihan'}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-2 p-2.5 rounded-2xl bg-white dark:bg-zinc-800">
        {SELECTABLE_CARD_COLORS.map((themeId) => {
          const preset = CARD_COLOR_PRESETS[themeId];
          const active = value === themeId;
          return (
            <button
              key={themeId}
              type="button"
              title={preset.label}
              onClick={() => onChange(themeId)}
              className={`h-8 rounded-xl ${preset.bgClass} flex items-center justify-center transition-transform ${
                active
                  ? 'ring-2 ring-zinc-950 dark:ring-white ring-offset-2 dark:ring-offset-zinc-800 scale-105'
                  : 'opacity-85 hover:opacity-100'
              }`}
            >
              {active && <Check className={`w-3.5 h-3.5 ${preset.textClass}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const QuickAddModals: React.FC<QuickAddModalsProps> = ({
  activeModal,
  onClose,
  onOpenModal,
  cards,
  expenseCategories,
  incomeCategories,
  prefillTx,
  editingTx,
  editingCard,
  editingBill,
  editingAsset,
  editingGoal,
  editingInstallment,
  editingSplitBill,
  editingDebtReceivable,
  onSaveTransaction,
  onSaveCard,
  onSaveBill,
  onSaveAsset,
  onSaveGoal,
  onSaveInstallment,
  onSaveSplitBill,
  onSaveDebtReceivable,
  onAddCategory,
}) => {
  const todayISO = '2026-12-09';

  // Transaction form state
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txTitle, setTxTitle] = useState('');
  const [txCardName, setTxCardName] = useState('Tunai / Lainnya');
  const [txDateISO, setTxDateISO] = useState(todayISO);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [txCategory, setTxCategory] = useState('Makanan');
  const [txRepeat, setTxRepeat] = useState('Tidak berulang');
  const [txAdminFee, setTxAdminFee] = useState('');
  const [showAdminInput, setShowAdminInput] = useState(false);
  const [txReimbursed, setTxReimbursed] = useState(false);
  const [txExclude, setTxExclude] = useState(false);
  const [txTagsInput, setTxTagsInput] = useState('');
  const [showTagsInput, setShowTagsInput] = useState(false);
  const [txNotes, setTxNotes] = useState('');
  const [txSplitCount, setTxSplitCount] = useState(1);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // AI Chat & Receipt states
  const [chatPrompt, setChatPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResultNote, setAiResultNote] = useState<string | null>(null);
  const [aiRecordedItems, setAiRecordedItems] = useState<
    { title: string; amount: number; type: 'expense' | 'income'; cardName: string; category: string }[]
  >([]);

  // Add Cash state
  const [cashAmount, setCashAmount] = useState('');
  const [cashDateISO, setCashDateISO] = useState(todayISO);
  const [cashNote, setCashNote] = useState('');

  // Card form state
  const [cardName, setCardName] = useState('');
  const [cardBank, setCardBank] = useState('BCA');
  const [cardType, setCardType] = useState<CardType>('paylater');
  const [cardBalance, setCardBalance] = useState('');
  const [cardLimit, setCardLimit] = useState('');
  const [cardDueDay, setCardDueDay] = useState('25');
  const [cardOpenedDate, setCardOpenedDate] = useState('2025-01-15');
  const [cardInterestRate, setCardInterestRate] = useState('2.5');
  const [cardNotes, setCardNotes] = useState('');
  const [cardTheme, setCardTheme] = useState<CardColorTheme>('spay-orange');

  // Bill form state
  const [billName, setBillName] = useState('');
  const [billProvider, setBillProvider] = useState('PLN');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState('Rumah Tangga');
  const [billDueDay, setBillDueDay] = useState('18');
  const [billDueMonth, setBillDueMonth] = useState('12');
  const [billFreq, setBillFreq] = useState<'monthly' | 'yearly'>('monthly');
  const [billAutoDebit, setBillAutoDebit] = useState(true);
  const [billCardName, setBillCardName] = useState(cards[0]?.name || 'BCA Prioritas Debit');
  const [billColor, setBillColor] = useState<BillItem['colorTheme']>('emerald');
  const [billNotes, setBillNotes] = useState('');

  // Asset form state
  const [assetName, setAssetName] = useState('');
  const [assetGroup, setAssetGroup] = useState<AssetItem['group']>('portfolio');
  const [assetCurrency, setAssetCurrency] = useState<CurrencyCode>('IDR');
  const [assetAmount, setAssetAmount] = useState('');
  const [assetInvested, setAssetInvested] = useState('');
  const [assetHoldings, setAssetHoldings] = useState('1');
  const [assetDateISO, setAssetDateISO] = useState(todayISO);
  const [assetSubtitle, setAssetSubtitle] = useState('');
  const [assetColor, setAssetColor] = useState<AssetItem['colorTheme']>('emerald');
  const [assetNotes, setAssetNotes] = useState('');

  // Goal / Pocket form state
  const [goalKind, setGoalKind] = useState<'pocket' | 'goal'>('goal');
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalMonthly, setGoalMonthly] = useState('1000000');
  const [goalTargetDateISO, setGoalTargetDateISO] = useState('2028-12-31');
  const [goalColor, setGoalColor] = useState<GoalItem['colorTheme']>('emerald');
  const [goalNotes, setGoalNotes] = useState('');

  // Installment form state
  const [instTitle, setInstTitle] = useState('');
  const [instProvider, setInstProvider] = useState('SPayLater');
  const [instCardId, setInstCardId] = useState('');
  const [instTotal, setInstTotal] = useState('');
  const [instTenor, setInstTenor] = useState('6');
  const [instPaidMonths, setInstPaidMonths] = useState('0');
  const [instInterest, setInstInterest] = useState('0');
  const [instStartDate, setInstStartDate] = useState(todayISO);
  const [instDueDay, setInstDueDay] = useState('25');
  const [instColor, setInstColor] = useState<CardColorTheme>('spay-orange');
  const [instNotes, setInstNotes] = useState('');

  // Split Bill form state
  const [sbTitle, setSbTitle] = useState('');
  const [sbMerchant, setSbMerchant] = useState('');
  const [sbTotal, setSbTotal] = useState('');
  const [sbMyShare, setSbMyShare] = useState('');
  const [sbDateISO, setSbDateISO] = useState(todayISO);
  const [sbCardName, setSbCardName] = useState(cards[0]?.name || 'GoPay Later Cicil');
  const [sbColor, setSbColor] = useState<CardColorTheme>('gopay-teal');
  const [sbParticipants, setSbParticipants] = useState<SplitBillParticipant[]>([
    { id: 'p_1', name: 'Teman 1', amount: 0, isPaid: false },
  ]);
  const [sbNotes, setSbNotes] = useState('');

  // Debt / Receivable form state
  const [drKind, setDrKind] = useState<'debt' | 'receivable'>('receivable');
  const [drPerson, setDrPerson] = useState('');
  const [drTitle, setDrTitle] = useState('');
  const [drTotal, setDrTotal] = useState('');
  const [drPaid, setDrPaid] = useState('0');
  const [drDateISO, setDrDateISO] = useState(todayISO);
  const [drDueDateISO, setDrDueDateISO] = useState('2026-12-30');
  const [drCardName, setDrCardName] = useState(cards[0]?.name || 'BCA Prioritas Debit');
  const [drColor, setDrColor] = useState<CardColorTheme>('violet-dusk');
  const [drNotes, setDrNotes] = useState('');

  useEffect(() => {
    if (activeModal === 'editTx' && editingTx) {
      setTxType(editingTx.type === 'income' ? 'income' : 'expense');
      setTxAmount(String(editingTx.amount));
      setTxTitle(editingTx.title);
      setTxCardName(editingTx.cardName);
      setTxDateISO(editingTx.dateISO);
      setTxCategory(editingTx.category);
      setTxRepeat(editingTx.repeat || 'Tidak berulang');
      setTxReimbursed(Boolean(editingTx.reimbursed));
      setTxExclude(Boolean(editingTx.excludeFromSpending));
      setTxAdminFee(editingTx.adminFee ? String(editingTx.adminFee) : '');
      setShowAdminInput(Boolean(editingTx.adminFee));
      setTxTagsInput(editingTx.tags?.join(', ') || '');
      setShowTagsInput(Boolean(editingTx.tags?.length));
      setTxNotes(editingTx.notes || '');
      setTxSplitCount(1);
    } else if (activeModal === 'addTx') {
      setTxType(prefillTx?.type === 'income' ? 'income' : 'expense');
      setTxAmount(prefillTx?.amount ? String(prefillTx.amount) : '');
      setTxTitle(prefillTx?.title || '');
      setTxCardName(prefillTx?.cardName || cards[0]?.name || 'Tunai / Lainnya');
      setTxDateISO(prefillTx?.dateISO || todayISO);
      setTxCategory(prefillTx?.category || 'Makanan');
      setTxRepeat('Tidak berulang');
      setTxAdminFee('');
      setShowAdminInput(false);
      setTxReimbursed(false);
      setTxExclude(false);
      setTxTagsInput('');
      setShowTagsInput(false);
      setTxNotes('');
      setTxSplitCount(1);
      setShowDatePicker(false);
    }
  }, [activeModal, editingTx, prefillTx, cards]);

  useEffect(() => {
    if (activeModal === 'editCard' && editingCard) {
      setCardName(editingCard.name);
      setCardBank(editingCard.bank);
      setCardType(editingCard.type);
      setCardBalance(String(editingCard.balance));
      setCardLimit(String(editingCard.limitAmount));
      setCardDueDay(String(editingCard.dueDay || 25));
      setCardOpenedDate(editingCard.openedDateISO || '2025-01-15');
      setCardInterestRate(String(editingCard.interestRate ?? 2.5));
      setCardNotes(editingCard.notes || '');
      setCardTheme(editingCard.themeVariant);
    } else if (activeModal === 'addCard') {
      setCardName('');
      setCardBank('SPayLater');
      setCardType('paylater');
      setCardBalance('');
      setCardLimit('10000000');
      setCardDueDay('25');
      setCardOpenedDate(todayISO);
      setCardInterestRate('2.5');
      setCardNotes('');
      setCardTheme('spay-orange');
    }
  }, [activeModal, editingCard]);

  useEffect(() => {
    if (activeModal === 'editBill' && editingBill) {
      setBillName(editingBill.name);
      setBillProvider(editingBill.provider || editingBill.name);
      setBillAmount(String(editingBill.amount));
      setBillCategory(editingBill.category);
      setBillDueDay(String(editingBill.dueDay));
      setBillDueMonth(String(editingBill.dueMonth || 12));
      setBillFreq(editingBill.frequency);
      setBillAutoDebit(editingBill.autoDebit);
      setBillCardName(editingBill.cardName);
      setBillColor(editingBill.colorTheme);
      setBillNotes(editingBill.notes || '');
    } else if (activeModal === 'addBill') {
      setBillName('');
      setBillProvider('PLN');
      setBillAmount('');
      setBillCategory('Rumah Tangga');
      setBillDueDay('18');
      setBillDueMonth('12');
      setBillFreq('monthly');
      setBillAutoDebit(true);
      setBillCardName(cards[0]?.name || 'BCA Prioritas Debit');
      setBillColor('emerald');
      setBillNotes('');
    }
  }, [activeModal, editingBill, cards]);

  useEffect(() => {
    if (activeModal === 'editAsset' && editingAsset) {
      setAssetName(editingAsset.name);
      setAssetGroup(editingAsset.group);
      setAssetCurrency(editingAsset.currencyCode);
      setAssetAmount(String(editingAsset.nativeAmount));
      setAssetInvested(String(editingAsset.investedIdr ?? editingAsset.valueIdr));
      setAssetHoldings(String(editingAsset.holdingsCount ?? 1));
      setAssetDateISO(editingAsset.acquiredDateISO || todayISO);
      setAssetSubtitle(editingAsset.subtitle || '');
      setAssetColor(editingAsset.colorTheme);
      setAssetNotes(editingAsset.notes || '');
    } else if (activeModal === 'addAsset') {
      setAssetName('');
      setAssetGroup('portfolio');
      setAssetCurrency('IDR');
      setAssetAmount('');
      setAssetInvested('');
      setAssetHoldings('1');
      setAssetDateISO(todayISO);
      setAssetSubtitle('');
      setAssetColor('emerald');
      setAssetNotes('');
    }
  }, [activeModal, editingAsset]);

  useEffect(() => {
    if (activeModal === 'editGoal' && editingGoal) {
      setGoalKind(editingGoal.kind || 'goal');
      setGoalName(editingGoal.name);
      setGoalTarget(String(editingGoal.targetAmount));
      setGoalSaved(String(editingGoal.savedAmount));
      setGoalMonthly(String(editingGoal.monthlyPlan));
      setGoalTargetDateISO(editingGoal.targetDateISO || '2028-12-31');
      setGoalColor(editingGoal.colorTheme);
      setGoalNotes(editingGoal.notes || '');
    } else if (activeModal === 'addGoal') {
      setGoalKind('goal');
      setGoalName('');
      setGoalTarget('');
      setGoalSaved('0');
      setGoalMonthly('1000000');
      setGoalTargetDateISO('2028-12-31');
      setGoalColor('emerald');
      setGoalNotes('');
    }
  }, [activeModal, editingGoal]);

  useEffect(() => {
    if (activeModal === 'editInstallment' && editingInstallment) {
      setInstTitle(editingInstallment.title);
      setInstProvider(editingInstallment.provider);
      setInstCardId(editingInstallment.cardId || '');
      setInstTotal(String(editingInstallment.totalAmount));
      setInstTenor(String(editingInstallment.tenorMonths));
      setInstPaidMonths(String(editingInstallment.paidMonths));
      setInstInterest(String(editingInstallment.interestRatePct));
      setInstStartDate(editingInstallment.startDateISO);
      setInstDueDay(String(editingInstallment.dueDay));
      setInstColor(editingInstallment.colorTheme);
      setInstNotes(editingInstallment.notes || '');
    } else if (activeModal === 'addInstallment') {
      const firstPl = cards.find((c) => c.type === 'paylater');
      setInstTitle('');
      setInstProvider(firstPl?.bank || 'SPayLater');
      setInstCardId(firstPl?.id || '');
      setInstTotal('');
      setInstTenor('6');
      setInstPaidMonths('0');
      setInstInterest('0');
      setInstStartDate(todayISO);
      setInstDueDay('25');
      setInstColor('spay-orange');
      setInstNotes('');
    }
  }, [activeModal, editingInstallment, cards]);

  useEffect(() => {
    if (activeModal === 'editSplitBill' && editingSplitBill) {
      setSbTitle(editingSplitBill.title);
      setSbMerchant(editingSplitBill.merchant);
      setSbTotal(String(editingSplitBill.totalAmount));
      setSbMyShare(String(editingSplitBill.myShare));
      setSbDateISO(editingSplitBill.dateISO);
      setSbCardName(editingSplitBill.cardName);
      setSbColor(editingSplitBill.colorTheme);
      setSbParticipants(editingSplitBill.participants);
      setSbNotes(editingSplitBill.notes || '');
    } else if (activeModal === 'addSplitBill') {
      setSbTitle('');
      setSbMerchant('');
      setSbTotal('');
      setSbMyShare('');
      setSbDateISO(todayISO);
      setSbCardName(cards[0]?.name || 'GoPay Later Cicil');
      setSbColor('gopay-teal');
      setSbParticipants([
        { id: `p_${Date.now()}_1`, name: 'Teman 1', amount: 0, isPaid: false },
      ]);
      setSbNotes('');
    }
  }, [activeModal, editingSplitBill, cards]);

  useEffect(() => {
    if (activeModal === 'editDebtReceivable' && editingDebtReceivable) {
      setDrKind(editingDebtReceivable.kind);
      setDrPerson(editingDebtReceivable.personOrEntity);
      setDrTitle(editingDebtReceivable.title);
      setDrTotal(String(editingDebtReceivable.totalAmount));
      setDrPaid(String(editingDebtReceivable.paidAmount));
      setDrDateISO(editingDebtReceivable.dateISO);
      setDrDueDateISO(editingDebtReceivable.dueDateISO);
      setDrCardName(editingDebtReceivable.cardName || cards[0]?.name || 'BCA Prioritas Debit');
      setDrColor(editingDebtReceivable.colorTheme);
      setDrNotes(editingDebtReceivable.notes || '');
    } else if (activeModal === 'addDebtReceivable') {
      setDrKind('receivable');
      setDrPerson('');
      setDrTitle('');
      setDrTotal('');
      setDrPaid('0');
      setDrDateISO(todayISO);
      setDrDueDateISO('2026-12-30');
      setDrCardName(cards[0]?.name || 'BCA Prioritas Debit');
      setDrColor('violet-dusk');
      setDrNotes('');
    }
  }, [activeModal, editingDebtReceivable, cards]);

  if (!activeModal) return null;

  // Quick Add Floating Menu
  if (activeModal === 'quickMenu') {
    const menuItems: { label: string; icon: React.ReactNode; action: ActiveModalType; badge?: string }[] = [
      { label: 'Tambah Transaksi', icon: <Plus className="w-5 h-5" />, action: 'addTx' },
      { label: 'Catat via Chat', icon: <MessageSquare className="w-5 h-5" />, action: 'chatAI', badge: 'AI' },
      { label: 'Pindai Struk', icon: <Camera className="w-5 h-5" />, action: 'scanAI', badge: 'AI' },
      { label: 'Tambah Tunai', icon: <Banknote className="w-5 h-5" />, action: 'addCash' },
      { label: 'Tambah Kartu / PayLater', icon: <CreditCard className="w-5 h-5" />, action: 'addCard' },
      { label: 'Tambah Cicilan', icon: <Layers className="w-5 h-5" />, action: 'addInstallment' },
      { label: 'Buat Split Bill', icon: <Users className="w-5 h-5" />, action: 'addSplitBill' },
      { label: 'Catat Utang / Piutang', icon: <HandCoins className="w-5 h-5" />, action: 'addDebtReceivable' },
      { label: 'Tambah Tagihan', icon: <Receipt className="w-5 h-5" />, action: 'addBill' },
      { label: 'Tambah Aset', icon: <Briefcase className="w-5 h-5" />, action: 'addAsset' },
      { label: 'Kantung / Goal Baru', icon: <PiggyBank className="w-5 h-5" />, action: 'addGoal' },
    ];
    return (
      <div
        className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end justify-center pb-24 px-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-[320px] max-h-[75vh] overflow-y-auto rounded-[30px] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl shadow-2xl border border-zinc-200/70 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800"
          onClick={(e) => e.stopPropagation()}
        >
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onOpenModal(item.action)}
              className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-zinc-100/80 dark:hover:bg-zinc-800 transition-colors"
            >
              <div className="flex items-center gap-3.5 text-zinc-900 dark:text-white">
                <span className="text-zinc-700 dark:text-zinc-300">{item.icon}</span>
                <span className="text-sm font-bold">{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[11px] font-extrabold text-purple-700 dark:text-purple-400">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Add / Edit Transaction Modal
  if (activeModal === 'addTx' || activeModal === 'editTx') {
    const categories = txType === 'expense' ? expenseCategories : incomeCategories;
    const rawNum = Number(txAmount) || 0;
    const finalAmount = txSplitCount > 1 ? Math.round(rawNum / txSplitCount) : rawNum;
    const canSubmit = rawNum > 0;

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex p-1 rounded-full bg-white dark:bg-zinc-800 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setTxType('expense');
                  setTxCategory(expenseCategories[0] || 'Makanan');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition-colors ${
                  txType === 'expense'
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('income');
                  setTxCategory(incomeCategories[0] || 'Gaji');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 transition-colors ${
                  txType === 'income'
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                Pemasukan
              </button>
            </div>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => {
                const matchedCard = cards.find((c) => c.name === txCardName);
                onSaveTransaction(
                  {
                    type: txType,
                    amount: finalAmount,
                    title: txTitle.trim() || txCategory,
                    category: txCategory,
                    cardId: matchedCard?.id,
                    cardName: txCardName,
                    dateISO: txDateISO,
                    timeLabel: new Date().toTimeString().slice(0, 5),
                    status: 'billed',
                    source: matchedCard?.type === 'paylater' ? 'PAYLATER' : prefillTx?.source || 'MANUAL',
                    adminFee: Number(txAdminFee) || 0,
                    reimbursed: txReimbursed,
                    excludeFromSpending: txExclude,
                    repeat: txRepeat,
                    notes: txNotes.trim() || undefined,
                    tags: txTagsInput
                      ? txTagsInput.split(',').map((s) => s.trim()).filter(Boolean)
                      : undefined,
                  },
                  editingTx?.id
                );
                onClose();
              }}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                canSubmit
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'bg-zinc-300 dark:bg-zinc-700 text-white/70 cursor-not-allowed'
              }`}
            >
              <Check className="w-5 h-5" />
            </button>
          </div>

          <div className="text-center space-y-2">
            <input
              type="number"
              inputMode="numeric"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="0"
              className="w-full text-center text-5xl font-extrabold bg-transparent text-zinc-900 dark:text-white tabular-nums outline-none placeholder:text-zinc-400"
            />
            {txSplitCount > 1 && rawNum > 0 && (
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
                Dibagi {txSplitCount} orang → Rp {formatNumberID(finalAmount)} per porsi
              </p>
            )}
            <input
              type="text"
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="Deskripsi / nama merchant (opsional)"
              className="w-full text-center text-sm bg-transparent text-zinc-700 dark:text-zinc-200 outline-none placeholder:text-zinc-400"
            />
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <select
              value={txCardName}
              onChange={(e) => setTxCardName(e.target.value)}
              className="px-4 py-2 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-900 dark:text-white outline-none"
            >
              <option value="Tunai / Lainnya">Tunai / Lainnya</option>
              {cards.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.type === 'paylater' ? 'PayLater' : c.type === 'debit' ? 'Debit' : 'Lainnya'})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDatePicker((v) => !v)}
                className="px-4 py-2 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                {txDateISO === todayISO ? 'Hari ini (9 Des 2026)' : txDateISO}
              </button>
              <input
                type="date"
                value={txDateISO}
                onChange={(e) => setTxDateISO(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold outline-none"
              />
            </div>
          </div>

          {showDatePicker && (
            <div className="rounded-3xl bg-white dark:bg-zinc-800 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>Desember 2026</span>
                <div className="flex gap-2 text-purple-700 dark:text-purple-400">
                  <ChevronLeft className="w-4 h-4" />
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-zinc-400">
                <span>MIN</span>
                <span>SEN</span>
                <span>SEL</span>
                <span>RAB</span>
                <span>KAM</span>
                <span>JUM</span>
                <span>SAB</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold">
                <span />
                <span />
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                  const iso = `2026-12-${String(day).padStart(2, '0')}`;
                  const active = txDateISO === iso;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setTxDateISO(iso);
                        setShowDatePicker(false);
                      }}
                      className={`h-8 w-8 mx-auto rounded-full flex items-center justify-center tabular-nums transition-colors ${
                        active
                          ? 'bg-purple-700 text-white font-bold'
                          : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTxCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                  txCategory === cat
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-zinc-900 dark:text-amber-200'
                    : 'bg-white dark:bg-zinc-800 border-zinc-200/70 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {cat}
              </button>
            ))}

            {addingCat ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nama kategori"
                  className="w-28 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-800 text-xs outline-none border border-zinc-300"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newCategoryName.trim()) {
                      onAddCategory(txType, newCategoryName.trim());
                      setTxCategory(newCategoryName.trim());
                      setNewCategoryName('');
                    }
                    setAddingCat(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-zinc-950 text-white text-xs font-bold"
                >
                  Simpan
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingCat(true)}
                className="px-4 py-2 rounded-full text-xs font-semibold border border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400"
              >
                + Kategori baru
              </button>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold">
              <Repeat className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={txRepeat}
                onChange={(e) => setTxRepeat(e.target.value)}
                className="bg-transparent outline-none"
              >
                <option value="Tidak berulang">Tidak berulang</option>
                <option value="Mingguan">Setiap minggu</option>
                <option value="Bulanan">Setiap bulan</option>
              </select>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdminInput((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  showAdminInput
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                    : 'border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                + Biaya admin
              </button>
              <button
                type="button"
                onClick={() => setTxReimbursed((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  txReimbursed
                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                    : 'border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {txReimbursed ? '✓ Reimburse' : '+ Reimburse'}
              </button>
              <button
                type="button"
                onClick={() => setTxExclude((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  txExclude
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {txExclude ? '✓ Dikecualikan' : '+ Kecualikan'}
              </button>
              <button
                type="button"
                onClick={() => setShowTagsInput((v) => !v)}
                className="px-3.5 py-2 rounded-full text-xs font-semibold border border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400"
              >
                + Tag
              </button>
              <button
                type="button"
                onClick={() => setTxSplitCount((n) => (n >= 4 ? 1 : n + 1))}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  txSplitCount > 1
                    ? 'border-purple-700 bg-purple-50 text-purple-800'
                    : 'border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {txSplitCount > 1 ? `Split ÷${txSplitCount}` : '+ Split'}
              </button>
            </div>

            {showAdminInput && (
              <input
                type="number"
                value={txAdminFee}
                onChange={(e) => setTxAdminFee(e.target.value)}
                placeholder="Nominal biaya admin (Rp)"
                className="w-56 text-center rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-semibold tabular-nums"
              />
            )}
            {showTagsInput && (
              <input
                type="text"
                value={txTagsInput}
                onChange={(e) => setTxTagsInput(e.target.value)}
                placeholder="Pisahkan tag dengan koma, mis. kantor, liburan"
                className="w-64 text-center rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs"
              />
            )}
            <input
              type="text"
              value={txNotes}
              onChange={(e) => setTxNotes(e.target.value)}
              placeholder="Catatan tambahan transaksi (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-4 py-2.5 text-xs outline-none"
            />
          </div>
        </div>
      </div>
    );
  }

  // Log by Chat (Gemini AI — supports 1 or multiple transactions in one message)
  if (activeModal === 'chatAI') {
    const handleParseChat = async () => {
      if (!chatPrompt.trim()) return;
      setAiLoading(true);
      setAiError(null);
      setAiResultNote(null);
      setAiRecordedItems([]);
      try {
        const res = await fetch('/api/ai/parse-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: chatPrompt,
            cards: cards.map((c) => c.name),
            categories: expenseCategories,
            incomeCategories,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(
            'Fitur Catat via Chat AI memerlukan backend server dan tidak aktif pada hosting statis (GitHub Pages). Gunakan tab input manual.'
          );
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memproses catatan.');

        const list = Array.isArray(data.transactions)
          ? data.transactions
          : data.amount
          ? [data]
          : [];

        if (list.length === 0) {
          throw new Error('Tidak ada transaksi yang terdeteksi dari teks tersebut.');
        }

        const recorded: {
          title: string;
          amount: number;
          type: 'expense' | 'income';
          cardName: string;
          category: string;
        }[] = [];

        for (const item of list) {
          const itemType: 'expense' | 'income' = item.type === 'income' ? 'income' : 'expense';
          const amt = Number(item.amount) || 0;
          if (amt <= 0) continue;
          const cardNameVal = item.cardName || 'Tunai / Lainnya';
          const matchedCard = cards.find((c) => c.name === cardNameVal);
          const titleVal = item.title || 'Transaksi Chat';
          const categoryVal = item.category || (itemType === 'income' ? 'Lainnya' : 'Makanan');

          onSaveTransaction({
            type: itemType,
            amount: amt,
            title: titleVal,
            category: categoryVal,
            subcategory: item.subcategory,
            cardId: matchedCard?.id,
            cardName: cardNameVal,
            dateISO: item.dateISO || todayISO,
            timeLabel: new Date().toTimeString().slice(0, 5),
            status: 'unbilled',
            source: 'CHAT',
          });
          recorded.push({
            title: titleVal,
            amount: amt,
            type: itemType,
            cardName: cardNameVal,
            category: categoryVal,
          });
        }

        setAiRecordedItems(recorded);
        setAiResultNote(
          data.replyNote || `${recorded.length} transaksi berhasil dicatat otomatis!`
        );
        setChatPrompt('');
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      } finally {
        setAiLoading(false);
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-600" />
              Catat via Chat
            </h3>
            <span className="w-10" />
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center">
            Ketik satu atau beberapa transaksi sekaligus (pisahkan dengan koma atau baris baru). AI akan memisahkan nominal, kategori, dan kartunya otomatis.
          </p>

          <div className="flex flex-wrap gap-1.5 justify-center">
            {[
              'Kopi Kenangan 38rb GoPay Later, bensin Shell 250rb Mandiri Debit',
              'Belanja Superindo 420rb SPayLater\nMakan siang 65rb tunai\nBonus masuk 3jt BCA Prioritas',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setChatPrompt(sample)}
                className="px-3 py-1.5 rounded-2xl bg-white dark:bg-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-left"
              >
                {sample.replace(/\n/g, ' · ')}
              </button>
            ))}
          </div>

          <textarea
            rows={4}
            value={chatPrompt}
            onChange={(e) => setChatPrompt(e.target.value)}
            placeholder="Contoh:&#10;Kopi 35rb GoPay Later&#10;Bensin 200rb Mandiri&#10;Gaji masuk 5jt BCA"
            className="w-full rounded-2xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-4 text-sm outline-none"
          />

          {aiError && <p className="text-xs font-semibold text-rose-600 text-center">{aiError}</p>}
          {aiResultNote && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 p-3 space-y-2">
              <p className="text-xs font-bold text-center">{aiResultNote}</p>
              {aiRecordedItems.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/50">
                  {aiRecordedItems.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[11px] gap-2">
                      <span className="truncate font-semibold">
                        {it.title} ({it.category} · {it.cardName})
                      </span>
                      <span className="font-extrabold tabular-nums shrink-0">
                        {it.type === 'income' ? '+' : '-'}Rp {formatNumberID(it.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={aiLoading || !chatPrompt.trim()}
            onClick={handleParseChat}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold disabled:opacity-50"
          >
            {aiLoading ? 'Memproses dengan AI...' : 'Catat Transaksi'}
          </button>
        </div>
      </div>
    );
  }

  // Scan Receipt (Gemini Multimodal AI)
  if (activeModal === 'scanAI') {
    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setAiLoading(true);
      setAiError(null);
      setAiResultNote(null);

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64 = String(reader.result || '');
          const res = await fetch('/api/ai/scan-receipt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: base64,
              mimeType: file.type,
              cards: cards.map((c) => c.name),
              categories: expenseCategories,
            }),
          });
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            throw new Error(
              'Fitur Scan Struk AI memerlukan backend server dan tidak aktif pada hosting statis (GitHub Pages). Gunakan input manual.'
            );
          }
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal memindai struk.');

          onSaveTransaction({
            type: data.type === 'income' ? 'income' : 'expense',
            amount: Number(data.amount) || 0,
            title: data.title || 'Struk Belanja',
            category: data.category || 'Makanan',
            subcategory: data.subcategory,
            cardName: data.cardName || cards[0]?.name || 'Tunai / Lainnya',
            dateISO: data.dateISO || todayISO,
            timeLabel: new Date().toTimeString().slice(0, 5),
            status: 'unbilled',
            source: 'RECEIPT',
          });
          setAiResultNote(data.summary || 'Struk berhasil dipindai dan ditambahkan!');
        } catch (err) {
          setAiError(err instanceof Error ? err.message : 'Gagal memindai gambar.');
        } finally {
          setAiLoading(false);
        }
      };
      reader.readAsDataURL(file);
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-purple-600" />
              Pindai Struk
            </h3>
            <span className="w-10" />
          </div>

          <label className="block rounded-3xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 p-8 text-center cursor-pointer hover:border-purple-600 transition-colors">
            <Camera className="w-8 h-8 mx-auto text-purple-600 mb-2" />
            <p className="text-sm font-bold text-zinc-900 dark:text-white">
              {aiLoading ? 'Sedang membaca struk...' : 'Pilih Foto Struk atau Bukti Transfer'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">Format JPG, PNG, atau WebP</p>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              disabled={aiLoading}
              className="hidden"
            />
          </label>

          {aiError && <p className="text-xs font-semibold text-rose-600 text-center">{aiError}</p>}
          {aiResultNote && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 p-3 text-xs font-semibold text-center">
              {aiResultNote}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Add Cash quick modal (with date & note)
  if (activeModal === 'addCash') {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-sm rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">Tambah Tunai</h3>
            <span className="w-10" />
          </div>
          <input
            type="number"
            value={cashAmount}
            onChange={(e) => setCashAmount(e.target.value)}
            placeholder="0"
            className="w-full text-center text-4xl font-extrabold bg-transparent outline-none tabular-nums"
          />
          <input
            type="date"
            value={cashDateISO}
            onChange={(e) => setCashDateISO(e.target.value)}
            className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
          />
          <input
            type="text"
            value={cashNote}
            onChange={(e) => setCashNote(e.target.value)}
            placeholder="Sumber / catatan tunai (opsional)"
            className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const amt = Number(cashAmount);
              if (amt > 0) {
                const cashCard = cards.find((c) => c.type === 'other');
                onSaveTransaction({
                  type: 'income',
                  amount: amt,
                  title: cashNote.trim() || 'Tambah Saldo Tunai',
                  category: 'Lainnya',
                  cardId: cashCard?.id,
                  cardName: cashCard?.name || 'Dompet Tunai Harian',
                  dateISO: cashDateISO || todayISO,
                  status: 'billed',
                  source: 'MANUAL',
                  notes: cashNote.trim() || undefined,
                });
                setCashAmount('');
                setCashNote('');
                onClose();
              }
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Tunai
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Card Modal (PayLater Digital / Debit / Lainnya)
  if (activeModal === 'addCard' || activeModal === 'editCard') {
    const bankPresets =
      cardType === 'paylater'
        ? ['SPayLater', 'GoPay Later', 'Kredivo', 'Akulaku', 'BCA PayLater', 'Mandiri PayLater', 'BRI Ceria']
        : cardType === 'debit'
        ? ['BCA', 'Mandiri', 'BRI', 'BNI', 'DBS', 'OCBC', 'Danamon', 'Krom', 'Jago', 'SeaBank']
        : ['Tunai', 'GoPay', 'OVO', 'Dana', 'ShopeePay'];

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <BankProviderLogo bank={cardBank} name={cardName} size="sm" />
              {activeModal === 'editCard' ? 'Edit Kartu / Akun' : 'Tambah Kartu Baru'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white dark:bg-zinc-800">
              {(
                [
                  { id: 'paylater', label: 'PayLater' },
                  { id: 'debit', label: 'Debit Bank' },
                  { id: 'other', label: 'Tunai/Lain' },
                ] as { id: CardType; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setCardType(t.id);
                    if (t.id === 'paylater') {
                      setCardBank('SPayLater');
                      setCardTheme('spay-orange');
                    } else if (t.id === 'debit') {
                      setCardBank('BCA');
                      setCardTheme('bca-black');
                    } else {
                      setCardBank('Tunai');
                      setCardTheme('cash-slate');
                    }
                  }}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    cardType === t.id
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'text-zinc-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              placeholder={
                cardType === 'paylater'
                  ? 'Nama PayLater (mis. SPayLater Limit Utama)'
                  : 'Nama kartu / rekening (mis. BCA Prioritas Debit)'
              }
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Bank / Provider</label>
                <select
                  value={bankPresets.includes(cardBank) ? cardBank : 'Lainnya'}
                  onChange={(e) => setCardBank(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                >
                  {bankPresets.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tanggal Aktivasi</label>
                <input
                  type="date"
                  value={cardOpenedDate}
                  onChange={(e) => setCardOpenedDate(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">
                  {cardType === 'paylater' ? 'Sisa Limit (Rp)' : 'Saldo Saat Ini (Rp)'}
                </label>
                <input
                  type="number"
                  value={cardBalance}
                  onChange={(e) => setCardBalance(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">
                  {cardType === 'paylater' ? 'Total Limit (Rp)' : 'Target Limit / Batas'}
                </label>
                <input
                  type="number"
                  value={cardLimit}
                  onChange={(e) => setCardLimit(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            {cardType === 'paylater' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500 px-1">Tgl Jatuh Tempo</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={cardDueDay}
                    onChange={(e) => setCardDueDay(e.target.value)}
                    placeholder="25"
                    className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500 px-1">Bunga / bln (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={cardInterestRate}
                    onChange={(e) => setCardInterestRate(e.target.value)}
                    placeholder="2.5"
                    className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                  />
                </div>
              </div>
            )}

            <input
              type="text"
              value={cardNotes}
              onChange={(e) => setCardNotes(e.target.value)}
              placeholder="Catatan kartu (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <CardColorSwatches value={cardTheme} onChange={setCardTheme} />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!cardName.trim()) return;
              const bal = Number(cardBalance) || 0;
              const lim = Number(cardLimit) || 0;
              onSaveCard(
                {
                  name: cardName.trim(),
                  bank: cardBank.trim() || 'Bank',
                  type: cardType,
                  balance: bal,
                  limitAmount: lim,
                  startOfMonthBalance: editingCard?.startOfMonthBalance ?? bal,
                  moneyIn: editingCard?.moneyIn ?? 0,
                  usedThisMonth:
                    editingCard?.usedThisMonth ?? (cardType === 'paylater' ? Math.max(0, lim - bal) : 0),
                  currency: 'IDR',
                  themeVariant: cardTheme,
                  dueDay: cardType === 'paylater' ? Math.min(31, Math.max(1, Number(cardDueDay) || 25)) : undefined,
                  openedDateISO: cardOpenedDate || todayISO,
                  interestRate: cardType === 'paylater' ? Number(cardInterestRate) || 0 : undefined,
                  notes: cardNotes.trim() || undefined,
                  history: editingCard?.history ?? [
                    {
                      id: `ch_${Date.now()}`,
                      dateISO: cardOpenedDate || todayISO,
                      title: 'Kartu dibuat di FinLog',
                      amount: bal,
                      kind: 'info',
                      note: cardType === 'paylater' ? `Limit ${formatNumberID(lim)}` : 'Saldo awal',
                    },
                  ],
                },
                editingCard?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Kartu
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Bill Modal
  if (activeModal === 'addBill' || activeModal === 'editBill') {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <BillProviderIcon provider={billProvider} name={billName} />
              {activeModal === 'editBill' ? 'Edit Tagihan' : 'Tambah Tagihan'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Provider / Layanan</label>
                <select
                  value={billProvider}
                  onChange={(e) => {
                    setBillProvider(e.target.value);
                    if (!billName) setBillName(e.target.value);
                  }}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                >
                  <option value="PLN">PLN Mobile / Listrik</option>
                  <option value="PDAM">PDAM Air</option>
                  <option value="BPJS Kesehatan">BPJS Kesehatan</option>
                  <option value="Spotify">Spotify</option>
                  <option value="Netflix">Netflix</option>
                  <option value="IndiHome">IndiHome / WiFi</option>
                  <option value="Telkomsel">Telkomsel / Pascabayar</option>
                  <option value="Asuransi">Asuransi</option>
                  <option value="Arisan">Arisan / Rutin</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Frekuensi</label>
                <select
                  value={billFreq}
                  onChange={(e) => setBillFreq(e.target.value as 'monthly' | 'yearly')}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                >
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              placeholder="Nama tagihan (mis. Internet IndiHome)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-1">
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tgl Jatuh Tempo</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Nominal Tagihan (Rp)</label>
                <input
                  type="number"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
              >
                {expenseCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={billCardName}
                onChange={(e) => setBillCardName(e.target.value)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="Tunai / Lainnya">Tunai / Lainnya</option>
              </select>
            </div>

            <div className="grid grid-cols-7 gap-2 p-2.5 rounded-2xl bg-white dark:bg-zinc-800">
              {(
                [
                  { id: 'emerald', cls: 'bg-emerald-600' },
                  { id: 'sky', cls: 'bg-sky-600' },
                  { id: 'crimson', cls: 'bg-rose-600' },
                  { id: 'slate', cls: 'bg-zinc-800' },
                  { id: 'violet', cls: 'bg-violet-600' },
                  { id: 'amber', cls: 'bg-amber-500' },
                  { id: 'teal', cls: 'bg-teal-600' },
                ] as { id: BillItem['colorTheme']; cls: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setBillColor(c.id)}
                  className={`h-8 rounded-xl ${c.cls} flex items-center justify-center ${
                    billColor === c.id ? 'ring-2 ring-zinc-950 dark:ring-white ring-offset-2' : 'opacity-80'
                  }`}
                >
                  {billColor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={billNotes}
              onChange={(e) => setBillNotes(e.target.value)}
              placeholder="Catatan / ID Pelanggan (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <label className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-zinc-800 text-sm font-semibold">
              <span>Auto-debit</span>
              <input
                type="checkbox"
                checked={billAutoDebit}
                onChange={(e) => setBillAutoDebit(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!billName.trim()) return;
              const matchedCard = cards.find((c) => c.name === billCardName);
              const amt = Number(billAmount) || 0;
              onSaveBill(
                {
                  name: billName.trim(),
                  provider: billProvider,
                  category: billCategory,
                  amount: amt,
                  dueDay: Math.min(31, Math.max(1, Number(billDueDay) || 18)),
                  dueMonth: Math.min(12, Math.max(1, Number(billDueMonth) || 12)),
                  frequency: billFreq,
                  isPaid: editingBill?.isPaid ?? false,
                  autoDebit: billAutoDebit,
                  platform: matchedCard?.type === 'paylater' ? 'PayLater Digital' : 'Kartu Debit',
                  cardId: matchedCard?.id,
                  cardName: billCardName,
                  colorTheme: billColor,
                  shortBadge: billProvider.slice(0, 4).toUpperCase(),
                  notes: billNotes.trim() || undefined,
                  history: editingBill?.history ?? [
                    {
                      id: `bh_${Date.now()}`,
                      dateISO: todayISO,
                      title: 'Tagihan rutin dibuat',
                      amount: amt,
                      kind: 'info',
                      note: `Jatuh tempo tgl ${billDueDay}`,
                    },
                  ],
                },
                editingBill?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Tagihan
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Asset Modal
  if (activeModal === 'addAsset' || activeModal === 'editAsset') {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {activeModal === 'editAsset' ? 'Edit Aset' : 'Tambah Aset'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="Nama aset (mis. Bibit Reksa Dana, Emas Antam)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={assetGroup}
                onChange={(e) => setAssetGroup(e.target.value as AssetItem['group'])}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
              >
                <option value="portfolio">Portofolio / Investasi</option>
                <option value="currency">Mata Uang Asing</option>
                <option value="property">Properti</option>
                <option value="vehicle">Kendaraan</option>
              </select>
              <select
                value={assetCurrency}
                onChange={(e) => setAssetCurrency(e.target.value as CurrencyCode)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
              >
                <option value="IDR">IDR (Rupiah)</option>
                <option value="USD">USD (Dolar AS)</option>
                <option value="SGD">SGD (Dolar SG)</option>
                <option value="JPY">JPY (Yen)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">
                  Nilai Saat Ini ({assetCurrency})
                </label>
                <input
                  type="number"
                  value={assetAmount}
                  onChange={(e) => setAssetAmount(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Modal Awal (IDR)</label>
                <input
                  type="number"
                  value={assetInvested}
                  onChange={(e) => setAssetInvested(e.target.value)}
                  placeholder="Opsional"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tanggal Perolehan</label>
                <input
                  type="date"
                  value={assetDateISO}
                  onChange={(e) => setAssetDateISO(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Jumlah Unit / Lot</label>
                <input
                  type="number"
                  min={1}
                  value={assetHoldings}
                  onChange={(e) => setAssetHoldings(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>
            <input
              type="text"
              value={assetSubtitle}
              onChange={(e) => setAssetSubtitle(e.target.value)}
              placeholder="Subtitel (mis. Saham Bluechip, Logam Mulia)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />
            <input
              type="text"
              value={assetNotes}
              onChange={(e) => setAssetNotes(e.target.value)}
              placeholder="Catatan aset (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />
            <div className="grid grid-cols-8 gap-1.5 p-2 rounded-2xl bg-white dark:bg-zinc-800">
              {(
                [
                  { id: 'obsidian', cls: 'bg-zinc-900' },
                  { id: 'emerald', cls: 'bg-emerald-600' },
                  { id: 'terracotta', cls: 'bg-orange-600' },
                  { id: 'cobalt', cls: 'bg-blue-600' },
                  { id: 'indigo', cls: 'bg-violet-600' },
                  { id: 'amber', cls: 'bg-amber-500' },
                  { id: 'sky', cls: 'bg-sky-500' },
                  { id: 'rose', cls: 'bg-rose-600' },
                ] as { id: AssetItem['colorTheme']; cls: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAssetColor(c.id)}
                  className={`h-7 rounded-lg ${c.cls} flex items-center justify-center ${
                    assetColor === c.id ? 'ring-2 ring-zinc-950 dark:ring-white ring-offset-1' : 'opacity-80'
                  }`}
                >
                  {assetColor === c.id && <Check className="w-3 h-3 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const native = Number(assetAmount) || 0;
              if (!assetName.trim() || native <= 0) return;
              const valIdr = Math.round(native * CURRENCY_RATES_TO_IDR[assetCurrency]);
              const invIdr = Number(assetInvested) || Math.round(valIdr * 0.92);
              onSaveAsset(
                {
                  name: assetName.trim(),
                  group: assetGroup,
                  currencyCode: assetCurrency,
                  nativeAmount: native,
                  valueIdr: valIdr,
                  investedIdr: invIdr,
                  holdingsCount: Math.max(1, Number(assetHoldings) || 1),
                  subtitle: assetSubtitle.trim() || (assetGroup === 'currency' ? 'Mata uang' : 'Aset pribadi'),
                  acquiredDateISO: assetDateISO || todayISO,
                  colorTheme: assetColor,
                  notes: assetNotes.trim() || undefined,
                  history: editingAsset?.history ?? [
                    {
                      id: `ah_${Date.now()}`,
                      dateISO: assetDateISO || todayISO,
                      title: 'Aset dicatat di FinLog',
                      amount: valIdr,
                      kind: 'in',
                      note: `${native} ${assetCurrency}`,
                    },
                  ],
                },
                editingAsset?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Aset
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Kantung & Goals Modal
  if (activeModal === 'addGoal' || activeModal === 'editGoal') {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {activeModal === 'editGoal' ? 'Edit Kantung / Goal' : 'Kantung & Goals Baru'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setGoalKind('pocket')}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  goalKind === 'pocket'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-500'
                }`}
              >
                Kantung (Pocket)
              </button>
              <button
                type="button"
                onClick={() => setGoalKind('goal')}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  goalKind === 'goal'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-500'
                }`}
              >
                Target Goal
              </button>
            </div>

            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder={
                goalKind === 'pocket'
                  ? 'Nama kantung (mis. Kantung Dana Darurat)'
                  : 'Nama target (mis. Beli Rumah Pertama)'
              }
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Nominal Target (Rp)</label>
                <input
                  type="number"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Saldo Awal (Rp)</label>
                <input
                  type="number"
                  value={goalSaved}
                  onChange={(e) => setGoalSaved(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Setoran / bulan (Rp)</label>
                <input
                  type="number"
                  value={goalMonthly}
                  onChange={(e) => setGoalMonthly(e.target.value)}
                  placeholder="1000000"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tanggal Target</label>
                <input
                  type="date"
                  value={goalTargetDateISO}
                  onChange={(e) => setGoalTargetDateISO(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            <input
              type="text"
              value={goalNotes}
              onChange={(e) => setGoalNotes(e.target.value)}
              placeholder="Catatan tujuan atau strategi menabung (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <div className="grid grid-cols-7 gap-2 p-2.5 rounded-2xl bg-white dark:bg-zinc-800">
              {(
                [
                  { id: 'emerald', cls: 'bg-emerald-600' },
                  { id: 'teal', cls: 'bg-teal-600' },
                  { id: 'sky', cls: 'bg-sky-600' },
                  { id: 'violet', cls: 'bg-violet-600' },
                  { id: 'rose', cls: 'bg-rose-600' },
                  { id: 'amber', cls: 'bg-amber-500' },
                  { id: 'obsidian', cls: 'bg-zinc-900' },
                ] as { id: GoalItem['colorTheme']; cls: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setGoalColor(c.id)}
                  className={`h-8 rounded-xl ${c.cls} flex items-center justify-center ${
                    goalColor === c.id ? 'ring-2 ring-zinc-950 dark:ring-white ring-offset-2' : 'opacity-80'
                  }`}
                >
                  {goalColor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const target = Number(goalTarget) || 0;
              if (!goalName.trim() || target <= 0) return;
              const dateLabel = formatMonthYearLabel(goalTargetDateISO || '2028-12-31');
              const savedNum = Number(goalSaved) || 0;
              onSaveGoal(
                {
                  kind: goalKind,
                  name: goalName.trim(),
                  subtitle: `${goalKind === 'pocket' ? 'Kantung' : 'Target'} · ${dateLabel}`,
                  savedAmount: savedNum,
                  targetAmount: target,
                  monthlyPlan: Number(goalMonthly) || 1_000_000,
                  addedThisMonth: editingGoal?.addedThisMonth ?? savedNum,
                  targetDateLabel: dateLabel,
                  targetDateISO: goalTargetDateISO || '2028-12-31',
                  createdDateISO: editingGoal?.createdDateISO ?? todayISO,
                  colorTheme: goalColor,
                  linkedAssetsCount: editingGoal?.linkedAssetsCount ?? 0,
                  notes: goalNotes.trim() || undefined,
                  history: editingGoal?.history ?? [
                    {
                      id: `gh_${Date.now()}`,
                      dateISO: todayISO,
                      title: `${goalKind === 'pocket' ? 'Kantung' : 'Goal'} dibuat`,
                      amount: savedNum,
                      kind: 'in',
                      note: `Target ${formatNumberID(target)}`,
                    },
                  ],
                },
                editingGoal?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan {goalKind === 'pocket' ? 'Kantung' : 'Target Goal'}
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Installment (Cicilan) Modal
  if (activeModal === 'addInstallment' || activeModal === 'editInstallment') {
    const totalNum = Number(instTotal) || 0;
    const tenorNum = Math.max(1, Number(instTenor) || 1);
    const interestNum = Number(instInterest) || 0;
    const computedMonthly =
      totalNum > 0 ? Math.round((totalNum * (1 + (interestNum * tenorNum) / 100)) / tenorNum) : 0;

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <BankProviderLogo bank={instProvider} size="sm" />
              {activeModal === 'editInstallment' ? 'Edit Cicilan' : 'Tambah Cicilan PayLater'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={instTitle}
              onChange={(e) => setInstTitle(e.target.value)}
              placeholder="Nama cicilan (mis. MacBook Air M3)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={instProvider}
                onChange={(e) => setInstProvider(e.target.value)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
              >
                <option value="SPayLater">SPayLater</option>
                <option value="GoPay Later">GoPay Later</option>
                <option value="Kredivo">Kredivo</option>
                <option value="BCA PayLater">BCA PayLater</option>
                <option value="Akulaku">Akulaku</option>
              </select>
              <select
                value={instCardId}
                onChange={(e) => setInstCardId(e.target.value)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
              >
                <option value="">Tanpa kartu tertaut</option>
                {cards
                  .filter((c) => c.type === 'paylater')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Total Pokok (Rp)</label>
                <input
                  type="number"
                  value={instTotal}
                  onChange={(e) => setInstTotal(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tenor (Bulan)</label>
                <select
                  value={instTenor}
                  onChange={(e) => setInstTenor(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums outline-none"
                >
                  <option value="1">1 bulan (Bayar nanti)</option>
                  <option value="3">3 bulan</option>
                  <option value="6">6 bulan</option>
                  <option value="12">12 bulan</option>
                  <option value="24">24 bulan</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Sudah Bayar</label>
                <input
                  type="number"
                  min={0}
                  max={tenorNum}
                  value={instPaidMonths}
                  onChange={(e) => setInstPaidMonths(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Bunga %/bln</label>
                <input
                  type="number"
                  step="0.1"
                  value={instInterest}
                  onChange={(e) => setInstInterest(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Jatuh Tempo</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={instDueDay}
                  onChange={(e) => setInstDueDay(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-500 px-1">Tanggal Mulai Cicilan</label>
              <input
                type="date"
                value={instStartDate}
                onChange={(e) => setInstStartDate(e.target.value)}
                className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
              />
            </div>

            {computedMonthly > 0 && (
              <div className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 flex items-center justify-between text-xs">
                <span className="text-zinc-500 font-semibold">Estimasi Angsuran / bulan</span>
                <span className="font-extrabold text-zinc-900 dark:text-white tabular-nums">
                  Rp {formatNumberID(computedMonthly)}
                </span>
              </div>
            )}

            <input
              type="text"
              value={instNotes}
              onChange={(e) => setInstNotes(e.target.value)}
              placeholder="Catatan cicilan (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <CardColorSwatches value={instColor} onChange={setInstColor} />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!instTitle.trim() || totalNum <= 0) return;
              onSaveInstallment(
                {
                  title: instTitle.trim(),
                  provider: instProvider,
                  cardId: instCardId || undefined,
                  totalAmount: totalNum,
                  monthlyAmount: computedMonthly,
                  tenorMonths: tenorNum,
                  paidMonths: Math.min(tenorNum, Math.max(0, Number(instPaidMonths) || 0)),
                  interestRatePct: interestNum,
                  startDateISO: instStartDate || todayISO,
                  dueDay: Math.min(31, Math.max(1, Number(instDueDay) || 25)),
                  colorTheme: instColor,
                  notes: instNotes.trim() || undefined,
                  history: editingInstallment?.history ?? [
                    {
                      id: `ih_${Date.now()}`,
                      dateISO: instStartDate || todayISO,
                      title: 'Rencana cicilan dibuat',
                      amount: totalNum,
                      kind: 'info',
                      note: `${tenorNum}x @ Rp ${formatNumberID(computedMonthly)}/bln`,
                    },
                  ],
                },
                editingInstallment?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Cicilan
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Split Bill Modal
  if (activeModal === 'addSplitBill' || activeModal === 'editSplitBill') {
    const splitEqual = () => {
      const total = Number(sbTotal) || 0;
      const headCount = sbParticipants.length + 1;
      if (total <= 0 || headCount <= 0) return;
      const share = Math.round(total / headCount);
      setSbMyShare(String(share));
      setSbParticipants((prev) => prev.map((p) => ({ ...p, amount: share })));
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {activeModal === 'editSplitBill' ? 'Edit Split Bill' : 'Split Bill Baru'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={sbTitle}
              onChange={(e) => setSbTitle(e.target.value)}
              placeholder="Judul acara (mis. Makan Malam Tim)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={sbMerchant}
                onChange={(e) => setSbMerchant(e.target.value)}
                placeholder="Merchant / Restoran"
                className="rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
              />
              <input
                type="date"
                value={sbDateISO}
                onChange={(e) => setSbDateISO(e.target.value)}
                className="rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Total Tagihan (Rp)</label>
                <input
                  type="number"
                  value={sbTotal}
                  onChange={(e) => setSbTotal(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Porsi Saya (Rp)</label>
                <input
                  type="number"
                  value={sbMyShare}
                  onChange={(e) => setSbMyShare(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <select
              value={sbCardName}
              onChange={(e) => setSbCardName(e.target.value)}
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            >
              {cards.map((c) => (
                <option key={c.id} value={c.name}>
                  Dibayar via: {c.name}
                </option>
              ))}
              <option value="Tunai / Lainnya">Dibayar via: Tunai / Lainnya</option>
            </select>

            <div className="rounded-2xl bg-white dark:bg-zinc-800 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                  Peserta Patungan ({sbParticipants.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={splitEqual}
                    className="text-[11px] font-bold text-purple-700 dark:text-purple-400"
                  >
                    Bagi Rata Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSbParticipants((prev) => [
                        ...prev,
                        { id: `p_${Date.now()}`, name: `Teman ${prev.length + 1}`, amount: 0, isPaid: false },
                      ])
                    }
                    className="px-2.5 py-1 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-bold"
                  >
                    + Orang
                  </button>
                </div>
              </div>

              {sbParticipants.map((p, idx) => (
                <div key={p.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) =>
                      setSbParticipants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                    placeholder="Nama teman"
                    className="flex-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="number"
                    value={p.amount || ''}
                    onChange={(e) =>
                      setSbParticipants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, amount: Number(e.target.value) || 0 } : item
                        )
                      )
                    }
                    placeholder="Nominal"
                    className="w-28 rounded-xl bg-zinc-100 dark:bg-zinc-900 px-3 py-2 text-xs tabular-nums outline-none"
                  />
                  {sbParticipants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSbParticipants((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <input
              type="text"
              value={sbNotes}
              onChange={(e) => setSbNotes(e.target.value)}
              placeholder="Catatan split bill (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <CardColorSwatches value={sbColor} onChange={setSbColor} />
          </div>

          <button
            type="button"
            onClick={() => {
              const tot = Number(sbTotal) || 0;
              if (!sbTitle.trim() || tot <= 0) return;
              const myShareNum = Number(sbMyShare) || Math.round(tot / (sbParticipants.length + 1));
              onSaveSplitBill(
                {
                  title: sbTitle.trim(),
                  merchant: sbMerchant.trim() || sbTitle.trim(),
                  totalAmount: tot,
                  myShare: myShareNum,
                  dateISO: sbDateISO || todayISO,
                  cardName: sbCardName,
                  colorTheme: sbColor,
                  participants: sbParticipants.filter((p) => p.name.trim()),
                  notes: sbNotes.trim() || undefined,
                  history: editingSplitBill?.history ?? [
                    {
                      id: `sbh_${Date.now()}`,
                      dateISO: sbDateISO || todayISO,
                      title: 'Split bill dibuat',
                      amount: tot,
                      kind: 'out',
                      note: `${sbParticipants.length} peserta patungan`,
                    },
                  ],
                },
                editingSplitBill?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan Split Bill
          </button>
        </div>
      </div>
    );
  }

  // Add / Edit Utang & Piutang Modal
  if (activeModal === 'addDebtReceivable' || activeModal === 'editDebtReceivable') {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
        <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {activeModal === 'editDebtReceivable' ? 'Edit Utang / Piutang' : 'Catat Utang / Piutang'}
            </h3>
            <span className="w-10" />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setDrKind('receivable')}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  drKind === 'receivable'
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-500'
                }`}
              >
                Piutang (Akan Diterima)
              </button>
              <button
                type="button"
                onClick={() => setDrKind('debt')}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  drKind === 'debt'
                    ? 'bg-rose-600 text-white'
                    : 'text-zinc-500'
                }`}
              >
                Utang (Wajib Dibayar)
              </button>
            </div>

            <input
              type="text"
              value={drPerson}
              onChange={(e) => setDrPerson(e.target.value)}
              placeholder={drKind === 'receivable' ? 'Nama peminjam (mis. Raka)' : 'Nama pemberi pinjaman'}
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />
            <input
              type="text"
              value={drTitle}
              onChange={(e) => setDrTitle(e.target.value)}
              placeholder="Keperluan / keterangan (mis. Dana Talangan Tiket)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-3 text-sm outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Total Nominal (Rp)</label>
                <input
                  type="number"
                  value={drTotal}
                  onChange={(e) => setDrTotal(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Sudah Dibayar (Rp)</label>
                <input
                  type="number"
                  value={drPaid}
                  onChange={(e) => setDrPaid(e.target.value)}
                  placeholder="0"
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Tanggal Catat</label>
                <input
                  type="date"
                  value={drDateISO}
                  onChange={(e) => setDrDateISO(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500 px-1">Jatuh Tempo</label>
                <input
                  type="date"
                  value={drDueDateISO}
                  onChange={(e) => setDrDueDateISO(e.target.value)}
                  className="w-full mt-1 rounded-2xl bg-white dark:bg-zinc-800 px-3 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            <select
              value={drCardName}
              onChange={(e) => setDrCardName(e.target.value)}
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            >
              {cards.map((c) => (
                <option key={c.id} value={c.name}>
                  Rekening terkait: {c.name}
                </option>
              ))}
              <option value="Tunai / Lainnya">Tunai / Lainnya</option>
            </select>

            <input
              type="text"
              value={drNotes}
              onChange={(e) => setDrNotes(e.target.value)}
              placeholder="Catatan tambahan (opsional)"
              className="w-full rounded-2xl bg-white dark:bg-zinc-800 px-4 py-2.5 text-sm outline-none"
            />

            <CardColorSwatches value={drColor} onChange={setDrColor} />
          </div>

          <button
            type="button"
            onClick={() => {
              const tot = Number(drTotal) || 0;
              const paidNum = Math.min(tot, Math.max(0, Number(drPaid) || 0));
              if (!drPerson.trim() || tot <= 0) return;
              onSaveDebtReceivable(
                {
                  kind: drKind,
                  personOrEntity: drPerson.trim(),
                  title: drTitle.trim() || (drKind === 'receivable' ? `Piutang ${drPerson.trim()}` : `Utang ke ${drPerson.trim()}`),
                  totalAmount: tot,
                  paidAmount: paidNum,
                  dateISO: drDateISO || todayISO,
                  dueDateISO: drDueDateISO || '2026-12-30',
                  cardName: drCardName,
                  colorTheme: drColor,
                  status: paidNum >= tot ? 'settled' : 'active',
                  notes: drNotes.trim() || undefined,
                  history: editingDebtReceivable?.history ?? [
                    {
                      id: `drh_${Date.now()}`,
                      dateISO: drDateISO || todayISO,
                      title: drKind === 'receivable' ? 'Piutang dicatat' : 'Utang dicatat',
                      amount: tot,
                      kind: drKind === 'receivable' ? 'out' : 'in',
                      note: `Jatuh tempo ${drDueDateISO}`,
                    },
                  ],
                },
                editingDebtReceivable?.id
              );
              onClose();
            }}
            className="w-full h-12 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-bold"
          >
            Simpan {drKind === 'receivable' ? 'Piutang' : 'Utang'}
          </button>
        </div>
      </div>
    );
  }

  return null;
};
