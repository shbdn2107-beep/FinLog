import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  Layers,
  LayoutGrid,
  LogIn,
  PieChart,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  User as UserIcon,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinLogLogo } from './components/FinLogLogo';
import { AddWorkspaceModal, WelcomeEntrance } from './components/WelcomeEntrance';
import { OverviewView } from './components/OverviewView';
import { InsightStoryModal } from './components/InsightStoryModal';
import { WalletView } from './components/WalletView';
import { PayLaterView } from './components/PayLaterView';
import { SpendingView } from './components/SpendingView';
import { BudgetView } from './components/BudgetView';
import { BillsView } from './components/BillsView';
import { AssetsView } from './components/AssetsView';
import { GoalsView } from './components/GoalsView';
import { SettingsView } from './components/SettingsView';
import { PeriodRecapModal } from './components/PeriodRecapModal';
import { QuickAddModals, type ActiveModalType } from './components/QuickAddModals';
import { DEMO_FINANCE_STATE, EMPTY_FINANCE_STATE, ZERO_FINANCE_STATE } from './data/demoData';
import { DEFAULT_WORKSPACES, WORKSPACE_CATEGORY_META } from './data/workspaceTemplates';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  deleteBillFromFirestore,
  deleteCardFromFirestore,
  deleteTransactionFromFirestore,
  ensureUserProfile,
  loadUserFinanceFromFirestore,
  saveAssetToFirestore,
  saveBillToFirestore,
  saveBudgetToFirestore,
  saveCardToFirestore,
  saveGoalToFirestore,
  saveTransactionToFirestore,
  syncSnapshotToFirestore,
  updateUserProfilePrefs,
} from './lib/firestoreStore';
import type {
  AssetItem,
  BillItem,
  BudgetCategoryItem,
  CardAccount,
  CurrencyCode,
  DebtReceivableItem,
  FinanceState,
  GoalItem,
  HistoryLogEntry,
  InsightStoryId,
  InstallmentPlan,
  ModulePage,
  OverviewTileConfig,
  SplitBillItem,
  TransactionItem,
  WorkspaceAccount,
} from './types/finance';
import { formatNumberID } from './utils/format';
import { LanguageProvider, PAGE_TITLES, useLanguage } from './utils/i18n';
import {
  detectAndUpdatePeriodRollover,
  getMonthKey,
  loadRecapTrackerSync,
  persistRecapTracker,
  type RecapPeriodKind,
  type RecapTrackerState,
} from './utils/periodRecap';
import {
  clearAllDeviceStorage,
  loadFromIndexedDB,
  loadLastOpenedPage,
  loadSyncState,
  loadWorkspacesSync,
  LS_KEYS,
  normalizeFinanceState,
  normalizeWorkspaces,
  persistStateToDevice,
  persistWorkspacesToDevice,
  saveLastOpenedPage,
  type DeviceLogBundle,
} from './utils/storage';

const PAGE_META: Record<ModulePage, { title: string; icon: React.ReactNode }> = {
  overview: { title: 'Ringkasan', icon: <LayoutGrid className="w-5 h-5" /> },
  wallet: { title: 'Dompet', icon: <CreditCard className="w-5 h-5" /> },
  paylater: { title: 'PayLater', icon: <Layers className="w-5 h-5" /> },
  spending: { title: 'Pengeluaran', icon: <Receipt className="w-5 h-5" /> },
  budget: { title: 'Anggaran', icon: <PieChart className="w-5 h-5" /> },
  bills: { title: 'Tagihan', icon: <CalendarClock className="w-5 h-5" /> },
  assets: { title: 'Aset', icon: <Briefcase className="w-5 h-5" /> },
  portfolio: { title: 'Portofolio', icon: <TrendingUp className="w-5 h-5" /> },
  goals: { title: 'Kantung & Goals', icon: <Target className="w-5 h-5" /> },
  settings: { title: 'Pengaturan', icon: <Settings className="w-5 h-5" /> },
};

const QUICK_MODULE_SWITCHER: { page: ModulePage; label: string; icon: React.ReactNode }[] = [
  { page: 'overview', label: 'Ringkasan', icon: <LayoutGrid className="w-4 h-4" /> },
  { page: 'wallet', label: 'Dompet', icon: <Wallet className="w-4 h-4" /> },
  { page: 'paylater', label: 'PayLater', icon: <Layers className="w-4 h-4" /> },
  { page: 'spending', label: 'Pengeluaran', icon: <Receipt className="w-4 h-4" /> },
  { page: 'budget', label: 'Anggaran', icon: <PieChart className="w-4 h-4" /> },
  { page: 'bills', label: 'Tagihan', icon: <CalendarClock className="w-4 h-4" /> },
  { page: 'assets', label: 'Aset', icon: <Briefcase className="w-4 h-4" /> },
  { page: 'portfolio', label: 'Portofolio', icon: <TrendingUp className="w-4 h-4" /> },
  { page: 'goals', label: 'Kantung & Goals', icon: <Target className="w-4 h-4" /> },
  { page: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> },
];

const TODAY_ISO = '2026-12-09';

function syncLatestNetWorth(state: FinanceState): FinanceState {
  const totalAssetsOwned = state.assets.reduce((s, a) => s + a.valueIdr, 0);
  const totalDebts = state.debts.reduce((s, d) => s + d.remainingAmount, 0);
  const installmentRem = (state.installments || []).reduce(
    (s, i) => s + Math.max(0, i.tenorMonths - i.paidMonths) * i.monthlyAmount,
    0
  );
  const personalDebtRem = (state.debtReceivables || [])
    .filter((d) => d.kind === 'debt' && d.status !== 'settled')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const paylaterUsed = state.cards
    .filter((c) => c.type === 'paylater')
    .reduce((s, c) => s + c.usedThisMonth, 0);

  const debtsTotal = totalDebts + installmentRem + personalDebtRem + paylaterUsed;
  const netWorth = Math.max(0, totalAssetsOwned - debtsTotal);

  const timeline = state.netWorthTimeline?.length ? [...state.netWorthTimeline] : [];
  if (timeline.length > 0) {
    const lastIdx = timeline.length - 1;
    timeline[lastIdx] = {
      ...timeline[lastIdx],
      assets: totalAssetsOwned,
      debts: debtsTotal,
      netWorth,
    };
  } else {
    timeline.push({
      monthLabel: 'Des',
      assets: totalAssetsOwned,
      debts: debtsTotal,
      netWorth,
    });
  }

  return {
    ...state,
    netWorthTimeline: timeline,
  };
}

function FinLogApp() {
  const { lang, setLang, tx } = useLanguage();
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    try {
      const saved =
        localStorage.getItem(LS_KEYS.demoMode) ?? localStorage.getItem('kasku_demo_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved =
        localStorage.getItem(LS_KEYS.darkMode) ?? localStorage.getItem('kasku_dark_v1');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [demoState, setDemoState] = useState<FinanceState>(() =>
    loadSyncState(LS_KEYS.demoState, DEMO_FINANCE_STATE)
  );
  const [userState, setUserState] = useState<FinanceState>(() =>
    loadSyncState(LS_KEYS.userState, EMPTY_FINANCE_STATE, 'kasku_user_state_v1')
  );

  const [workspaces, setWorkspaces] = useState<WorkspaceAccount[]>(() =>
    loadWorkspacesSync(DEFAULT_WORKSPACES, EMPTY_FINANCE_STATE, demoState)
  );
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_KEYS.activeWorkspaceId) || DEFAULT_WORKSPACES[0].id;
    } catch {
      return DEFAULT_WORKSPACES[0].id;
    }
  });
  const [showWelcomeEntrance, setShowWelcomeEntrance] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_KEYS.hasEnteredApp) !== 'true';
    } catch {
      return true;
    }
  });
  const [addWorkspaceModalOpen, setAddWorkspaceModalOpen] = useState(false);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const activeState = demoMode ? activeWorkspace.state : userState;

  const [activePage, setActivePage] = useState<ModulePage>(() =>
    loadLastOpenedPage(activeState.startPage || 'overview')
  );
  const [hideAmounts, setHideAmounts] = useState(false);
  const [activeStory, setActiveStory] = useState<InsightStoryId | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [moduleMenuOpen, setModuleMenuOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(LS_KEYS.lastSavedAt) || undefined;
    } catch {
      return undefined;
    }
  });

  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [editingCard, setEditingCard] = useState<CardAccount | null>(null);
  const [editingBill, setEditingBill] = useState<BillItem | null>(null);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);
  const [editingInstallment, setEditingInstallment] = useState<InstallmentPlan | null>(null);
  const [editingSplitBill, setEditingSplitBill] = useState<SplitBillItem | null>(null);
  const [editingDebtReceivable, setEditingDebtReceivable] = useState<DebtReceivableItem | null>(null);
  const [prefillTx, setPrefillTx] = useState<Partial<TransactionItem> | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [recapTracker, setRecapTracker] = useState<RecapTrackerState>(() =>
    loadRecapTrackerSync()
  );
  const [recapModal, setRecapModal] = useState<{
    open: boolean;
    kind: RecapPeriodKind;
    periodKey: string;
  }>(() => ({
    open: false,
    kind: 'monthly',
    periodKey: getMonthKey(new Date()),
  }));

  const monthLabel = 'Des 2026';

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 3000);
  };

  // Hydrate from IndexedDB if localStorage was cleared
  useEffect(() => {
    let active = true;
    const hydrateIdb = async () => {
      try {
        if (!localStorage.getItem(LS_KEYS.workspaces)) {
          const idbWorkspaces = await loadFromIndexedDB<Partial<WorkspaceAccount>[]>(LS_KEYS.workspaces);
          if (idbWorkspaces && idbWorkspaces.length > 0 && active) {
            setWorkspaces(normalizeWorkspaces(idbWorkspaces, DEFAULT_WORKSPACES, EMPTY_FINANCE_STATE));
          }
        }
        if (!localStorage.getItem(LS_KEYS.activeWorkspaceId)) {
          const idbActiveWs = await loadFromIndexedDB<string>(LS_KEYS.activeWorkspaceId);
          if (idbActiveWs && active) {
            setActiveWorkspaceId(idbActiveWs);
          }
        }
        if (!localStorage.getItem(LS_KEYS.demoState)) {
          const idbDemo = await loadFromIndexedDB<Partial<FinanceState>>(LS_KEYS.demoState);
          if (idbDemo && active) {
            setDemoState(normalizeFinanceState(idbDemo, DEMO_FINANCE_STATE));
          }
        }
        if (!localStorage.getItem(LS_KEYS.userState) && !localStorage.getItem('kasku_user_state_v1')) {
          const idbUser = await loadFromIndexedDB<Partial<FinanceState>>(LS_KEYS.userState);
          if (idbUser && active) {
            setUserState(normalizeFinanceState(idbUser, EMPTY_FINANCE_STATE));
          }
        }
        if (!localStorage.getItem(LS_KEYS.lastPage)) {
          const idbPage = await loadFromIndexedDB<ModulePage>(LS_KEYS.lastPage);
          if (idbPage && active) {
            setActivePage(idbPage);
          }
        }
      } catch {
        // ignore IDB read failures
      }
    };
    void hydrateIdb();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(LS_KEYS.darkMode, String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.demoMode, String(demoMode));
    } catch {
      // ignore
    }
  }, [demoMode]);

  // Autosave multi-workspaces + demo/user states to localStorage + IndexedDB
  useEffect(() => {
    const ts = persistWorkspacesToDevice(workspaces, activeWorkspaceId);
    setLastSavedAt(ts);
  }, [workspaces, activeWorkspaceId]);

  useEffect(() => {
    const ts = persistStateToDevice(LS_KEYS.demoState, demoState);
    setLastSavedAt(ts);
  }, [demoState]);

  useEffect(() => {
    const ts = persistStateToDevice(LS_KEYS.userState, userState);
    setLastSavedAt(ts);
  }, [userState]);

  // Save last opened page so reopening resumes right where user left off
  useEffect(() => {
    saveLastOpenedPage(activePage);
  }, [activePage]);

  // Automatic month-end / year-end achievement recap rollover detection
  useEffect(() => {
    const checkRollover = () => {
      const { tracker } = detectAndUpdatePeriodRollover(activeState);
      setRecapTracker(tracker);
    };
    checkRollover();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkRollover();
    };
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace.id, demoMode]);

  const handleOpenRecap = (
    kind: RecapPeriodKind,
    periodKey: string,
    notificationId?: string
  ) => {
    setRecapModal({ open: true, kind, periodKey });
    if (notificationId) {
      setRecapTracker((prev) => {
        const next: RecapTrackerState = {
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.id === notificationId ? { ...n, read: true } : n
          ),
        };
        persistRecapTracker(next);
        return next;
      });
    }
  };

  const handleDismissRecapNotification = (notificationId: string) => {
    setRecapTracker((prev) => {
      const next: RecapTrackerState = {
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== notificationId),
        dismissedIds: Array.from(new Set([...prev.dismissedIds, notificationId])),
      };
      persistRecapTracker(next);
      return next;
    });
  };

  const handleToggleRecapAuto = () => {
    setRecapTracker((prev) => {
      const next: RecapTrackerState = {
        ...prev,
        autoEnabled: !prev.autoEnabled,
      };
      persistRecapTracker(next);
      return next;
    });
  };

  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          setSyncing(true);
          await ensureUserProfile(nextUser.uid, nextUser.displayName || 'Pengguna FinLog', {
            mainCurrency: userState.mainCurrency,
            startPage: userState.startPage,
            totalBudget: userState.totalBudget,
            repeatBudgetMonthly: userState.repeatBudgetMonthly,
            demoMode,
          });
          const remote = await loadUserFinanceFromFirestore(nextUser.uid);
          if (remote) {
            setUserState((prev) => {
              const mergedBudgets =
                remote.budgets && remote.budgets.length > 0
                  ? remote.budgets.map((rb) => {
                      const fallback = prev.budgets.find((b) => b.category === rb.category);
                      return {
                        ...rb,
                        icon: rb.icon || fallback?.icon || 'utensils',
                        color: rb.color || fallback?.color || '#2563eb',
                        spent: rb.spent ?? fallback?.spent ?? 0,
                        subcategories: rb.subcategories || fallback?.subcategories || [],
                        monthlyHistory:
                          rb.monthlyHistory || fallback?.monthlyHistory || Array(12).fill(0),
                      };
                    })
                  : prev.budgets;

              return normalizeFinanceState(
                {
                  ...prev,
                  cards: remote.cards && remote.cards.length > 0 ? remote.cards : prev.cards,
                  transactions:
                    remote.transactions && remote.transactions.length > 0
                      ? remote.transactions
                      : prev.transactions,
                  bills: remote.bills && remote.bills.length > 0 ? remote.bills : prev.bills,
                  budgets: mergedBudgets,
                  goals: remote.goals && remote.goals.length > 0 ? remote.goals : prev.goals,
                  assets: remote.assets && remote.assets.length > 0 ? remote.assets : prev.assets,
                  totalBudget: remote.totalBudget ?? prev.totalBudget,
                  repeatBudgetMonthly: remote.repeatBudgetMonthly ?? prev.repeatBudgetMonthly,
                  mainCurrency: remote.mainCurrency ?? prev.mainCurrency,
                  startPage: remote.startPage ?? prev.startPage,
                },
                EMPTY_FINANCE_STATE
              );
            });
          }
        } catch (err) {
          console.error(err);
        } finally {
          setSyncing(false);
        }
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateActiveState = (updater: (prev: FinanceState) => FinanceState) => {
    const apply = (prev: FinanceState) => syncLatestNetWorth(updater(prev));
    if (demoMode) {
      setWorkspaces((prev) =>
        prev.map((ws) => (ws.id === activeWorkspace.id ? { ...ws, state: apply(ws.state) } : ws))
      );
      if (activeWorkspace.category === 'personal') {
        setDemoState(apply);
      }
    } else {
      setUserState(apply);
      setWorkspaces((prev) =>
        prev.map((ws) => (ws.id === activeWorkspace.id ? { ...ws, state: apply(ws.state) } : ws))
      );
    }
  };

  const handleSelectWorkspace = (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    setDemoMode(true);
    setShowWelcomeEntrance(false);
    setModuleMenuOpen(false);
    try {
      localStorage.setItem(LS_KEYS.hasEnteredApp, 'true');
    } catch {
      // ignore
    }
    const chosen = workspaces.find((w) => w.id === workspaceId);
    if (chosen) {
      notify(`Masuk ke ${chosen.name}`);
    }
  };

  const handleCreateWorkspace = (newWs: WorkspaceAccount) => {
    setWorkspaces((prev) => [newWs, ...prev]);
    setActiveWorkspaceId(newWs.id);
    setDemoMode(true);
    setShowWelcomeEntrance(false);
    setActivePage('overview');
    try {
      localStorage.setItem(LS_KEYS.hasEnteredApp, 'true');
    } catch {
      // ignore
    }
    notify(`Akun ${newWs.name} berhasil dibuat`);
  };

  const handleLogFamilyContribution = (memberId: string, amount: number, note: string) => {
    const member = activeWorkspace.members?.find((m) => m.id === memberId);
    if (!member || amount <= 0) return;

    const mainCard = activeWorkspace.state.cards.find((c) => c.type === 'debit') || activeWorkspace.state.cards[0];
    const tx: TransactionItem = {
      id: `tx_fam_${Date.now()}`,
      type: 'income',
      amount,
      title: `Kontribusi ${member.name}${note ? ` · ${note}` : ''}`,
      category: activeWorkspace.state.incomeCategories[0] || 'Kontribusi',
      cardId: mainCard?.id,
      cardName: mainCard?.name || 'Kas Keluarga',
      dateISO: TODAY_ISO,
      timeLabel: 'Baru saja',
      status: 'billed',
      source: 'MANUAL',
    };

    setWorkspaces((prev) =>
      prev.map((ws) => {
        if (ws.id !== activeWorkspace.id) return ws;
        const nextMembers = (ws.members || []).map((m) =>
          m.id === memberId
            ? { ...m, contributedThisMonth: m.contributedThisMonth + amount }
            : m
        );
        const nextCards = ws.state.cards.map((c) =>
          mainCard && c.id === mainCard.id
            ? { ...c, balance: c.balance + amount, moneyIn: c.moneyIn + amount }
            : c
        );
        return {
          ...ws,
          members: nextMembers,
          state: syncLatestNetWorth({
            ...ws.state,
            cards: nextCards,
            transactions: [tx, ...ws.state.transactions],
          }),
        };
      })
    );
    notify(`Kontribusi ${member.name} dicatat`);
  };

  const handleQuickCreateClientInvoice = (
    clientName: string,
    title: string,
    amount: number,
    dueDateISO: string
  ) => {
    const newReceivable: DebtReceivableItem = {
      id: `dr_inv_${Date.now()}`,
      kind: 'receivable',
      personOrEntity: clientName,
      title,
      totalAmount: amount,
      paidAmount: 0,
      dateISO: TODAY_ISO,
      dueDateISO,
      cardName: activeState.cards[0]?.name || 'Rekening Bisnis',
      colorTheme: 'emerald-luxe',
      status: 'active',
      notes: 'Dibuat dari Ringkasan Bisnis FinLog',
      history: [
        {
          id: `drh_${Date.now()}`,
          dateISO: TODAY_ISO,
          title: 'Invoice / Piutang dibuat',
          amount,
          kind: 'info',
        },
      ],
    };
    updateActiveState((prev) => ({
      ...prev,
      debtReceivables: [newReceivable, ...(prev.debtReceivables || [])],
    }));
    notify(`Tagihan ${clientName} dicatat ke Piutang`);
  };

  const canWriteCloud = Boolean(user && !demoMode);

  // Handlers
  const handleSaveTransaction = (
    txInput: Omit<TransactionItem, 'id'>,
    existingId?: string
  ) => {
    const uidSuffix = Math.random().toString(36).slice(2, 6);
    const id = existingId || `tx_${Date.now()}_${uidSuffix}`;
    const fullTx: TransactionItem = { ...txInput, id };

    updateActiveState((prev) => {
      const oldTx = existingId ? prev.transactions.find((t) => t.id === existingId) : null;
      const nextTransactions = existingId
        ? prev.transactions.map((t) => (t.id === existingId ? fullTx : t))
        : [fullTx, ...prev.transactions];

      let nextCards = prev.cards;
      if (!oldTx) {
        nextCards = prev.cards.map((c) => {
          if (c.id !== fullTx.cardId && c.name !== fullTx.cardName) return c;
          const histEntry: HistoryLogEntry = {
            id: `ch_${Date.now()}_${uidSuffix}`,
            dateISO: fullTx.dateISO,
            title: fullTx.title,
            amount: fullTx.amount,
            kind: fullTx.type === 'income' ? 'in' : 'out',
            note: fullTx.category,
          };
          if (fullTx.type === 'expense') {
            return {
              ...c,
              balance: Math.max(0, c.balance - fullTx.amount),
              usedThisMonth: c.usedThisMonth + fullTx.amount,
              history: [histEntry, ...(c.history || [])],
            };
          }
          if (fullTx.type === 'income') {
            return {
              ...c,
              balance: c.balance + fullTx.amount,
              moneyIn: c.moneyIn + fullTx.amount,
              history: [histEntry, ...(c.history || [])],
            };
          }
          return c;
        });
      }

      const nextBudgets = prev.budgets.map((b) => {
        if (b.category !== fullTx.category && b.category !== oldTx?.category) return b;
        const catTotal = nextTransactions
          .filter(
            (t) => t.type === 'expense' && !t.excludeFromSpending && t.category === b.category
          )
          .reduce((s, t) => s + t.amount, 0);
        return { ...b, spent: catTotal };
      });

      return {
        ...prev,
        transactions: nextTransactions,
        cards: nextCards,
        budgets: nextBudgets,
      };
    });

    if (selectedTx?.id === id) {
      setSelectedTx(fullTx);
    }
    setEditingTx(null);
    setPrefillTx(null);
    notify(existingId ? 'Transaksi diperbarui' : 'Transaksi dicatat');

    if (canWriteCloud && user) {
      void saveTransactionToFirestore(user.uid, fullTx);
    }
  };

  const handleDeleteTransaction = (txId: string) => {
    updateActiveState((prev) => {
      const removed = prev.transactions.find((t) => t.id === txId);
      const nextTransactions = prev.transactions.filter((t) => t.id !== txId);
      const nextBudgets = prev.budgets.map((b) => {
        if (!removed || b.category !== removed.category) return b;
        const catTotal = nextTransactions
          .filter(
            (t) => t.type === 'expense' && !t.excludeFromSpending && t.category === b.category
          )
          .reduce((s, t) => s + t.amount, 0);
        return { ...b, spent: catTotal };
      });
      return { ...prev, transactions: nextTransactions, budgets: nextBudgets };
    });
    if (selectedTx?.id === txId) setSelectedTx(null);
    notify('Transaksi dihapus');

    if (canWriteCloud && user) {
      void deleteTransactionFromFirestore(user.uid, txId);
    }
  };

  const handleToggleBilled = (txId: string) => {
    let updatedTx: TransactionItem | null = null;
    updateActiveState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => {
        if (t.id !== txId) return t;
        updatedTx = { ...t, status: t.status === 'billed' ? 'unbilled' : 'billed' };
        return updatedTx;
      }),
    }));
    if (selectedTx?.id === txId && updatedTx) {
      setSelectedTx(updatedTx);
    }
    if (canWriteCloud && user && updatedTx) {
      void saveTransactionToFirestore(user.uid, updatedTx);
    }
  };

  const handleSaveCard = (cardInput: Omit<CardAccount, 'id'>, existingId?: string) => {
    const id = existingId || `card_${Date.now()}`;
    const existing = existingId ? activeState.cards.find((c) => c.id === existingId) : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `ch_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Kartu diperbarui',
            amount: cardInput.balance,
            kind: 'info',
            note: `Saldo/Limit: Rp ${formatNumberID(cardInput.balance)}`,
          },
          ...(existing.history || []),
        ]
      : cardInput.history || [];

    const fullCard: CardAccount = { ...cardInput, id, history };
    updateActiveState((prev) => ({
      ...prev,
      cards: existingId
        ? prev.cards.map((c) => (c.id === existingId ? fullCard : c))
        : [...prev.cards, fullCard],
    }));
    setEditingCard(null);
    notify(existingId ? 'Kartu diperbarui' : 'Kartu ditambahkan');

    if (canWriteCloud && user) {
      void saveCardToFirestore(user.uid, fullCard);
    }
  };

  const handleDeleteCard = (cardId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
    }));
    notify('Kartu dihapus');
    if (canWriteCloud && user) {
      void deleteCardFromFirestore(user.uid, cardId);
    }
  };

  const handleTransfer = (fromCardId: string, toCardId: string, amount: number, note: string) => {
    const fromCard = activeState.cards.find((c) => c.id === fromCardId);
    const toCard = activeState.cards.find((c) => c.id === toCardId);
    if (!fromCard || !toCard || amount <= 0) return;

    const transferTx: TransactionItem = {
      id: `tx_trf_${Date.now()}`,
      type: 'transfer',
      amount,
      title: note || `Transfer ke ${toCard.name}`,
      category: 'Transfer',
      cardId: fromCard.id,
      cardName: fromCard.name,
      dateISO: TODAY_ISO,
      timeLabel: 'Baru saja',
      status: 'billed',
      source: 'MANUAL',
      excludeFromSpending: true,
    };

    updateActiveState((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => {
        if (c.id === fromCardId) {
          return {
            ...c,
            balance: Math.max(0, c.balance - amount),
            usedThisMonth: c.usedThisMonth + amount,
            history: [
              {
                id: `ch_${Date.now()}_out`,
                dateISO: TODAY_ISO,
                title: `Transfer ke ${toCard.name}`,
                amount,
                kind: 'out',
                note: note || undefined,
              },
              ...(c.history || []),
            ],
          };
        }
        if (c.id === toCardId) {
          return {
            ...c,
            balance: c.balance + amount,
            moneyIn: c.moneyIn + amount,
            history: [
              {
                id: `ch_${Date.now()}_in`,
                dateISO: TODAY_ISO,
                title: `Transfer masuk dari ${fromCard.name}`,
                amount,
                kind: 'in',
                note: note || undefined,
              },
              ...(c.history || []),
            ],
          };
        }
        return c;
      }),
      transactions: [transferTx, ...prev.transactions],
    }));
    notify('Transfer antar rekening dicatat');

    if (canWriteCloud && user) {
      void saveTransactionToFirestore(user.uid, transferTx);
    }
  };

  const handleToggleBillPaid = (billId: string) => {
    let toggledBill: BillItem | null = null;
    updateActiveState((prev) => {
      const nextBills = prev.bills.map((b) => {
        if (b.id !== billId) return b;
        const nextPaid = !b.isPaid;
        const log: HistoryLogEntry = {
          id: `bh_${Date.now()}`,
          dateISO: TODAY_ISO,
          title: nextPaid ? 'Tagihan dibayar lunas' : 'Status lunas dibatalkan',
          amount: b.amount,
          kind: nextPaid ? 'out' : 'info',
          note: b.cardName,
        };
        toggledBill = {
          ...b,
          isPaid: nextPaid,
          history: [log, ...(b.history || [])],
        };
        return toggledBill;
      });
      return { ...prev, bills: nextBills };
    });

    if (toggledBill) {
      const bill = toggledBill as BillItem;
      notify(bill.isPaid ? `${bill.name} ditandai Lunas` : `${bill.name} ditandai Belum Lunas`);
      if (canWriteCloud && user) {
        void saveBillToFirestore(user.uid, bill);
      }
    }
  };

  const handleUpdateBillAmount = (billId: string, newAmount: number) => {
    let updated: BillItem | null = null;
    updateActiveState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => {
        if (b.id !== billId) return b;
        updated = {
          ...b,
          amount: newAmount,
          priceAlertOldAmount: undefined,
          history: [
            {
              id: `bh_${Date.now()}`,
              dateISO: TODAY_ISO,
              title: 'Nominal tagihan disesuaikan',
              amount: newAmount,
              kind: 'info',
            },
            ...(b.history || []),
          ],
        };
        return updated;
      }),
      billChangeAlertsDismissed: [...prev.billChangeAlertsDismissed, billId],
    }));
    notify('Nominal tagihan diperbarui');
    if (canWriteCloud && user && updated) {
      void saveBillToFirestore(user.uid, updated);
    }
  };

  const handleDismissAlert = (billId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      billChangeAlertsDismissed: [...prev.billChangeAlertsDismissed, billId],
    }));
  };

  const handleSaveBill = (billInput: Omit<BillItem, 'id'>, existingId?: string) => {
    const id = existingId || `bill_${Date.now()}`;
    const existing = existingId ? activeState.bills.find((b) => b.id === existingId) : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `bh_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Detail tagihan diperbarui',
            amount: billInput.amount,
            kind: 'info',
          },
          ...(existing.history || []),
        ]
      : billInput.history || [];

    const fullBill: BillItem = { ...billInput, id, history };
    updateActiveState((prev) => ({
      ...prev,
      bills: existingId
        ? prev.bills.map((b) => (b.id === existingId ? fullBill : b))
        : [...prev.bills, fullBill],
    }));
    setEditingBill(null);
    notify(existingId ? 'Tagihan diperbarui' : 'Tagihan ditambahkan');
    if (canWriteCloud && user) {
      void saveBillToFirestore(user.uid, fullBill);
    }
  };

  const handleDeleteBill = (billId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      bills: prev.bills.filter((b) => b.id !== billId),
    }));
    notify('Tagihan dihapus');
    if (canWriteCloud && user) {
      void deleteBillFromFirestore(user.uid, billId);
    }
  };

  const handleUpdateBudgetCategory = (updated: BudgetCategoryItem) => {
    updateActiveState((prev) => ({
      ...prev,
      budgets: prev.budgets.map((b) => (b.id === updated.id ? updated : b)),
    }));
    if (canWriteCloud && user) {
      void saveBudgetToFirestore(user.uid, updated);
    }
  };

  const handleUpdateAllBudgets = (
    total: number,
    repeatMonthly: boolean,
    updatedList: BudgetCategoryItem[]
  ) => {
    updateActiveState((prev) => ({
      ...prev,
      totalBudget: total,
      repeatBudgetMonthly: repeatMonthly,
      budgets: updatedList,
    }));
    notify('Anggaran bulanan disimpan');
    if (canWriteCloud && user) {
      void updateUserProfilePrefs(user.uid, {
        totalBudget: total,
        repeatBudgetMonthly: repeatMonthly,
      });
      updatedList.forEach((b) => void saveBudgetToFirestore(user.uid, b));
    }
  };

  const handleSaveAsset = (assetInput: Omit<AssetItem, 'id'>, existingId?: string) => {
    const id = existingId || `asset_${Date.now()}`;
    const existing = existingId ? activeState.assets.find((a) => a.id === existingId) : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `ah_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Valuasi aset diperbarui',
            amount: assetInput.valueIdr,
            kind: 'info',
            note: `${assetInput.nativeAmount} ${assetInput.currencyCode}`,
          },
          ...(existing.history || []),
        ]
      : assetInput.history || [];

    const fullAsset: AssetItem = { ...assetInput, id, history };
    updateActiveState((prev) => ({
      ...prev,
      assets: existingId
        ? prev.assets.map((a) => (a.id === existingId ? fullAsset : a))
        : [...prev.assets, fullAsset],
    }));
    setEditingAsset(null);
    notify(existingId ? 'Aset diperbarui' : 'Aset ditambahkan');
    if (canWriteCloud && user) {
      void saveAssetToFirestore(user.uid, fullAsset);
    }
  };

  const handleDeleteAsset = (assetId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== assetId),
    }));
    notify('Aset dihapus');
  };

  const handleSaveGoal = (goalInput: Omit<GoalItem, 'id'>, existingId?: string) => {
    const id = existingId || `goal_${Date.now()}`;
    const existing = existingId ? activeState.goals.find((g) => g.id === existingId) : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `gh_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Detail kantung/goal diperbarui',
            amount: goalInput.savedAmount,
            kind: 'info',
          },
          ...(existing.history || []),
        ]
      : goalInput.history || [];

    const fullGoal: GoalItem = { ...goalInput, id, history };
    updateActiveState((prev) => ({
      ...prev,
      goals: existingId
        ? prev.goals.map((g) => (g.id === existingId ? fullGoal : g))
        : [...prev.goals, fullGoal],
    }));
    setEditingGoal(null);
    notify(existingId ? 'Kantung / Goal diperbarui' : 'Kantung / Goal baru dibuat');
    if (canWriteCloud && user) {
      void saveGoalToFirestore(user.uid, fullGoal);
    }
  };

  const handleContributeGoal = (
    goalId: string,
    amount: number,
    kind: 'in' | 'out' = 'in'
  ) => {
    let updatedGoal: GoalItem | null = null;
    updateActiveState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const delta = kind === 'out' ? -Math.min(g.savedAmount, amount) : amount;
        const nextSaved = Math.max(0, g.savedAmount + delta);
        const log: HistoryLogEntry = {
          id: `gh_${Date.now()}`,
          dateISO: TODAY_ISO,
          title: kind === 'out' ? 'Penarikan dana kantung' : 'Setoran dana masuk',
          amount,
          kind,
          note: `Saldo menjadi Rp ${formatNumberID(nextSaved)}`,
        };
        updatedGoal = {
          ...g,
          savedAmount: nextSaved,
          addedThisMonth: Math.max(0, g.addedThisMonth + delta),
          history: [log, ...(g.history || [])],
        };
        return updatedGoal;
      }),
    }));
    notify(kind === 'out' ? 'Dana ditarik dari kantung' : 'Setoran berhasil ditambahkan');
    if (canWriteCloud && user && updatedGoal) {
      void saveGoalToFirestore(user.uid, updatedGoal);
    }
  };

  const handleDeleteGoal = (goalId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
    notify('Kantung / Goal dihapus');
  };

  // PayLater Hub: Installments
  const handleSaveInstallment = (
    input: Omit<InstallmentPlan, 'id'>,
    existingId?: string
  ) => {
    const id = existingId || `inst_${Date.now()}`;
    const existing = existingId
      ? (activeState.installments || []).find((i) => i.id === existingId)
      : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `ih_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Rencana cicilan diperbarui',
            amount: input.monthlyAmount,
            kind: 'info',
          },
          ...existing.history,
        ]
      : input.history;

    const fullItem: InstallmentPlan = { ...input, id, history };
    updateActiveState((prev) => ({
      ...prev,
      installments: existingId
        ? (prev.installments || []).map((i) => (i.id === existingId ? fullItem : i))
        : [fullItem, ...(prev.installments || [])],
    }));
    setEditingInstallment(null);
    notify(existingId ? 'Cicilan diperbarui' : 'Cicilan baru ditambahkan');
  };

  const handlePayInstallment = (id: string) => {
    updateActiveState((prev) => {
      const target = (prev.installments || []).find((i) => i.id === id);
      if (!target || target.paidMonths >= target.tenorMonths) return prev;
      const nextPaid = target.paidMonths + 1;

      return {
        ...prev,
        installments: (prev.installments || []).map((i) =>
          i.id === id
            ? {
                ...i,
                paidMonths: nextPaid,
                history: [
                  {
                    id: `ih_${Date.now()}`,
                    dateISO: TODAY_ISO,
                    title: `Pembayaran cicilan ke-${nextPaid}`,
                    amount: i.monthlyAmount,
                    kind: 'out',
                    note: `${i.provider} (${nextPaid}/${i.tenorMonths})`,
                  },
                  ...i.history,
                ],
              }
            : i
        ),
        cards: prev.cards.map((c) => {
          if (c.id !== target.cardId && c.bank.toLowerCase() !== target.provider.toLowerCase()) {
            return c;
          }
          return {
            ...c,
            balance: Math.min(c.limitAmount, c.balance + target.monthlyAmount),
            usedThisMonth: Math.max(0, c.usedThisMonth - target.monthlyAmount),
            history: [
              {
                id: `ch_${Date.now()}`,
                dateISO: TODAY_ISO,
                title: `Cicilan ${target.title} (${nextPaid}/${target.tenorMonths})`,
                amount: target.monthlyAmount,
                kind: 'in',
                note: 'Limit dipulihkan',
              },
              ...(c.history || []),
            ],
          };
        }),
      };
    });
    notify('Angsuran cicilan dibayarkan');
  };

  const handleDeleteInstallment = (id: string) => {
    updateActiveState((prev) => ({
      ...prev,
      installments: (prev.installments || []).filter((i) => i.id !== id),
    }));
    notify('Cicilan dihapus');
  };

  // PayLater Hub: Split Bill
  const handleSaveSplitBill = (
    input: Omit<SplitBillItem, 'id'>,
    existingId?: string
  ) => {
    const id = existingId || `sb_${Date.now()}`;
    const existing = existingId
      ? (activeState.splitBills || []).find((s) => s.id === existingId)
      : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `sbh_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Split bill diperbarui',
            amount: input.totalAmount,
            kind: 'info',
          },
          ...existing.history,
        ]
      : input.history;

    const fullItem: SplitBillItem = { ...input, id, history };
    updateActiveState((prev) => ({
      ...prev,
      splitBills: existingId
        ? (prev.splitBills || []).map((s) => (s.id === existingId ? fullItem : s))
        : [fullItem, ...(prev.splitBills || [])],
    }));
    setEditingSplitBill(null);
    notify(existingId ? 'Split bill diperbarui' : 'Split bill disimpan');
  };

  const handleToggleSplitParticipant = (splitBillId: string, participantId: string) => {
    updateActiveState((prev) => ({
      ...prev,
      splitBills: (prev.splitBills || []).map((sb) => {
        if (sb.id !== splitBillId) return sb;
        let toggledName = '';
        let toggledAmt = 0;
        let nowPaid = false;
        const nextParticipants = sb.participants.map((p) => {
          if (p.id !== participantId) return p;
          toggledName = p.name;
          toggledAmt = p.amount;
          nowPaid = !p.isPaid;
          return {
            ...p,
            isPaid: nowPaid,
            paidDateISO: nowPaid ? TODAY_ISO : undefined,
          };
        });
        return {
          ...sb,
          participants: nextParticipants,
          history: [
            {
              id: `sbh_${Date.now()}`,
              dateISO: TODAY_ISO,
              title: nowPaid
                ? `${toggledName} melunasi bagian`
                : `Status lunas ${toggledName} dibatalkan`,
              amount: toggledAmt,
              kind: nowPaid ? 'in' : 'info',
            },
            ...sb.history,
          ],
        };
      }),
    }));
    notify('Status patungan diperbarui');
  };

  const handleDeleteSplitBill = (id: string) => {
    updateActiveState((prev) => ({
      ...prev,
      splitBills: (prev.splitBills || []).filter((s) => s.id !== id),
    }));
    notify('Split bill dihapus');
  };

  // PayLater Hub: Utang & Piutang
  const handleSaveDebtReceivable = (
    input: Omit<DebtReceivableItem, 'id'>,
    existingId?: string
  ) => {
    const id = existingId || `dr_${Date.now()}`;
    const existing = existingId
      ? (activeState.debtReceivables || []).find((d) => d.id === existingId)
      : null;
    const history: HistoryLogEntry[] = existing
      ? [
          {
            id: `drh_${Date.now()}`,
            dateISO: TODAY_ISO,
            title: 'Catatan diperbarui',
            amount: input.totalAmount,
            kind: 'info',
          },
          ...existing.history,
        ]
      : input.history;

    const fullItem: DebtReceivableItem = { ...input, id, history };
    updateActiveState((prev) => ({
      ...prev,
      debtReceivables: existingId
        ? (prev.debtReceivables || []).map((d) => (d.id === existingId ? fullItem : d))
        : [fullItem, ...(prev.debtReceivables || [])],
    }));
    setEditingDebtReceivable(null);
    notify(existingId ? 'Catatan utang/piutang diperbarui' : 'Utang/piutang dicatat');
  };

  const handlePayDebtReceivable = (id: string, amount: number) => {
    if (amount <= 0) return;
    updateActiveState((prev) => ({
      ...prev,
      debtReceivables: (prev.debtReceivables || []).map((d) => {
        if (d.id !== id) return d;
        const nextPaid = Math.min(d.totalAmount, d.paidAmount + amount);
        const settled = nextPaid >= d.totalAmount;
        return {
          ...d,
          paidAmount: nextPaid,
          status: settled ? 'settled' : 'active',
          history: [
            {
              id: `drh_${Date.now()}`,
              dateISO: TODAY_ISO,
              title: settled
                ? d.kind === 'receivable'
                  ? `Pelunasan diterima dari ${d.personOrEntity}`
                  : `Utang ke ${d.personOrEntity} dilunasi`
                : d.kind === 'receivable'
                ? `Cicilan diterima dari ${d.personOrEntity}`
                : `Pembayaran utang ke ${d.personOrEntity}`,
              amount,
              kind: d.kind === 'receivable' ? 'in' : 'out',
            },
            ...d.history,
          ],
        };
      }),
    }));
    notify('Pembayaran utang/piutang dicatat');
  };

  const handleDeleteDebtReceivable = (id: string) => {
    updateActiveState((prev) => ({
      ...prev,
      debtReceivables: (prev.debtReceivables || []).filter((d) => d.id !== id),
    }));
    notify('Catatan utang/piutang dihapus');
  };

  const handleUpdateTiles = (tiles: OverviewTileConfig[]) => {
    updateActiveState((prev) => ({ ...prev, overviewTiles: tiles }));
    notify('Tampilan Ringkasan disimpan');
  };

  const handleAddCategory = (kind: 'expense' | 'income', name: string) => {
    updateActiveState((prev) => ({
      ...prev,
      expenseCategories:
        kind === 'expense' && !prev.expenseCategories.includes(name)
          ? [...prev.expenseCategories, name]
          : prev.expenseCategories,
      incomeCategories:
        kind === 'income' && !prev.incomeCategories.includes(name)
          ? [...prev.incomeCategories, name]
          : prev.incomeCategories,
    }));
  };

  const handleLoginGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Berhasil masuk dengan akun Google');
    } catch {
      notify('Login dibatalkan atau terhalang pop-up browser');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      notify('Anda telah keluar dari akun');
    } catch {
      notify('Gagal keluar akun');
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    try {
      setSyncing(true);
      await syncSnapshotToFirestore(user.uid, userState, user.displayName || 'Pengguna FinLog');
      notify('Data pribadi tersinkron ke cloud');
    } catch {
      notify('Sinkronisasi gagal, periksa koneksi');
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleDemoMode = (next: boolean) => {
    setDemoMode(next);
    if (user) {
      void updateUserProfilePrefs(user.uid, { demoMode: next });
    }
    notify(next ? 'Mode Workspace Multi-Akun aktif' : 'Menggunakan data pribadi Anda');
  };

  const handleResetDemo = () => {
    const freshWorkspaces = JSON.parse(JSON.stringify(DEFAULT_WORKSPACES)) as WorkspaceAccount[];
    setWorkspaces(freshWorkspaces);
    setActiveWorkspaceId(freshWorkspaces[0].id);
    const fresh = normalizeFinanceState(null, DEMO_FINANCE_STATE);
    setDemoState(fresh);
    persistStateToDevice(LS_KEYS.demoState, fresh);
    notify('Data akun bawaan dipulihkan ke setelan awal');
  };

  const handleImportState = (imported: Partial<FinanceState>) => {
    const normalized = normalizeFinanceState({ ...activeState, ...imported }, EMPTY_FINANCE_STATE);
    updateActiveState(() => normalized);
    notify(tx('Data berhasil diimpor dan tersimpan', 'Data imported and saved'));
  };

  const handleFormatWorkspaceZero = () => {
    const blank = normalizeFinanceState(null, ZERO_FINANCE_STATE);
    setWorkspaces((prev) =>
      prev.map((ws) => (ws.id === activeWorkspace.id ? { ...ws, state: blank } : ws))
    );
    if (!demoMode) {
      setUserState(blank);
      persistStateToDevice(LS_KEYS.userState, blank);
    }
    if (activeWorkspace.category === 'personal' && demoMode) {
      setDemoState(blank);
      persistStateToDevice(LS_KEYS.demoState, blank);
    }
    setActivePage('overview');
    notify(tx('Akun diformat bersih dari 0', 'Workspace formatted to 0'));
  };

  const handleFormatAllDeviceZero = async () => {
    await clearAllDeviceStorage();
    const zeroState = normalizeFinanceState(null, ZERO_FINANCE_STATE);
    const cleanWs: WorkspaceAccount = {
      id: 'ws_clean_0',
      name: tx('Akun Utama', 'Main Account'),
      category: 'personal',
      accentColor: 'sky',
      createdAtISO: TODAY_ISO,
      state: zeroState,
    };
    setWorkspaces([cleanWs]);
    setActiveWorkspaceId(cleanWs.id);
    setUserState(zeroState);
    setDemoState(zeroState);
    setDemoMode(true);
    setActivePage('overview');
    try {
      localStorage.setItem(LS_KEYS.hasEnteredApp, 'true');
      localStorage.setItem(LS_KEYS.demoMode, 'true');
    } catch {
      // ignore
    }
    const ts = persistWorkspacesToDevice([cleanWs], cleanWs.id);
    persistStateToDevice(LS_KEYS.userState, zeroState);
    persistStateToDevice(LS_KEYS.demoState, zeroState);
    const resetTracker: RecapTrackerState = {
      lastMonthKey: getMonthKey(new Date()),
      lastYear: new Date().getFullYear(),
      autoEnabled: true,
      notifications: [],
      dismissedIds: [],
    };
    setRecapTracker(resetTracker);
    persistRecapTracker(resetTracker);
    if (ts) setLastSavedAt(ts);
    notify(tx('Semua data perangkat diformat bersih ke 0', 'All device storage formatted to 0'));
  };

  const handleImportDeviceLog = (bundle: DeviceLogBundle) => {
    const normalizedWs = normalizeWorkspaces(
      bundle.workspaces,
      DEFAULT_WORKSPACES,
      EMPTY_FINANCE_STATE
    );
    const targetActiveId =
      normalizedWs.find((w) => w.id === bundle.activeWorkspaceId)?.id || normalizedWs[0].id;
    const nextDemo = normalizeFinanceState(bundle.demoState, DEMO_FINANCE_STATE);
    const nextUser = normalizeFinanceState(bundle.userState, EMPTY_FINANCE_STATE);

    setWorkspaces(normalizedWs);
    setActiveWorkspaceId(targetActiveId);
    setDemoState(nextDemo);
    setUserState(nextUser);
    if (typeof bundle.demoMode === 'boolean') setDemoMode(bundle.demoMode);
    if (typeof bundle.darkMode === 'boolean') setDarkMode(bundle.darkMode);
    if (bundle.lastPage) setActivePage(bundle.lastPage);

    const ts = persistWorkspacesToDevice(normalizedWs, targetActiveId);
    persistStateToDevice(LS_KEYS.demoState, nextDemo);
    persistStateToDevice(LS_KEYS.userState, nextUser);
    if (ts) setLastSavedAt(ts);
    notify(tx('Log perangkat berhasil dipulihkan!', 'Device log restored successfully!'));
  };

  const currentMeta = PAGE_META[activePage] || PAGE_META.overview;
  const currentTitle = PAGE_TITLES[lang][activePage] || currentMeta.title;
  const activeWsMeta = WORKSPACE_CATEGORY_META[activeWorkspace.category];

  if (showWelcomeEntrance) {
    return (
      <>
        <WelcomeEntrance
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspace.id}
          onSelectWorkspace={handleSelectWorkspace}
          onOpenAddModal={() => setAddWorkspaceModalOpen(true)}
          onCloseToApp={() => {
            setShowWelcomeEntrance(false);
            try {
              localStorage.setItem(LS_KEYS.hasEnteredApp, 'true');
            } catch {
              // ignore
            }
          }}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
        />
        <AddWorkspaceModal
          open={addWorkspaceModalOpen}
          onClose={() => setAddWorkspaceModalOpen(false)}
          onCreate={handleCreateWorkspace}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen kasku-canvas-bg text-zinc-900 dark:text-zinc-100 flex">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/60 dark:border-zinc-800/80 bg-white/75 dark:bg-zinc-950/85 backdrop-blur-2xl px-4 py-6 justify-between z-30">
        <div className="space-y-4 overflow-y-auto no-scrollbar">
          {/* Brand */}
          <div className="flex items-center justify-between px-1.5">
            <FinLogLogo size="md" showSubtitle subtitle="Smart Ledger" />
            <button
              type="button"
              onClick={() => setHideAmounts((v) => !v)}
              title={hideAmounts ? 'Tampilkan angka' : 'Sembunyikan angka'}
              className="w-8 h-8 rounded-full hover:bg-zinc-200/60 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 shrink-0"
            >
              {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Active Workspace Switcher Card */}
          <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/80 dark:border-zinc-800 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  {activeWorkspace.category === 'family' ? (
                    <Users className="w-3.5 h-3.5" />
                  ) : activeWorkspace.category === 'business' ? (
                    <Building2 className="w-3.5 h-3.5" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-sky-600 dark:text-sky-400 truncate">
                    {activeWsMeta.label}
                  </p>
                  <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                    {activeWorkspace.name}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setShowWelcomeEntrance(true)}
                className="py-1.5 px-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3 h-3" />
                {tx('Tukar Akun', 'Switch')}
              </button>
              <button
                type="button"
                onClick={() => setAddWorkspaceModalOpen(true)}
                className="py-1.5 px-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                {tx('Tambah', 'Add')}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModal('quickMenu')}
            className="w-full py-2.5 px-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {tx('Catat Cepat', 'Quick Add')}
          </button>

          <nav className="space-y-1">
            {(
              [
                'overview',
                'wallet',
                'paylater',
                'spending',
                'budget',
                'bills',
                'assets',
                'portfolio',
                'goals',
                'settings',
              ] as ModulePage[]
            ).map((page) => {
              const active = activePage === page;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setActivePage(page)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  {PAGE_META[page].icon}
                  <span>{PAGE_TITLES[lang][page]}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account & Demo footer */}
        <div className="space-y-2.5 pt-4 border-t border-zinc-200/80 dark:border-zinc-800">
          {user ? (
            <div className="flex items-center gap-2.5 px-2 py-1.5">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(user.displayName || user.email || 'F').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">{user.displayName || 'Pengguna'}</p>
                <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLoginGoogle}
              className="w-full py-2 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Masuk Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 pt-4 pb-3 bg-[#eef2f8]/80 dark:bg-[#070910]/80 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            {/* Title + Mobile Module Switcher */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setModuleMenuOpen((o) => !o)}
                className="lg:hidden flex items-center gap-2 text-left min-w-0"
              >
                <FinLogLogo size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-lg sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white truncate">
                      {currentTitle}
                    </span>
                    <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                  </div>
                  <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                    {activeWsMeta.shortLabel} · {activeWorkspace.name}
                  </p>
                </div>
              </button>
              <div className="hidden lg:block">
                <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  {currentTitle}
                </h1>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowWelcomeEntrance(true)}
                className="lg:hidden px-2.5 sm:px-3 py-1.5 rounded-full ios26-glass text-xs font-bold text-zinc-800 dark:text-zinc-100 whitespace-nowrap shrink-0"
              >
                {tx('Akun', 'Account')}
              </button>

              <span className="hidden sm:inline-block px-3.5 py-1.5 rounded-full ios26-glass text-xs font-bold text-zinc-800 dark:text-zinc-200 tabular-nums whitespace-nowrap">
                {monthLabel}
              </span>

              <button
                type="button"
                onClick={() => setActiveModal('chatAI')}
                title={tx('Catat Cepat dengan AI', 'Quick AI Log')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {tx('Catat AI', 'AI Log')}
              </button>

              <button
                type="button"
                onClick={() => setActivePage('settings')}
                aria-label={tx('Pengaturan', 'Settings')}
                className="w-9 h-9 rounded-full ios26-glass flex items-center justify-center text-zinc-700 dark:text-zinc-300"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-32 lg:pb-12 pt-2">
          <div className="max-w-5xl mx-auto">
            {activePage === 'overview' && (
              <OverviewView
                state={activeState}
                workspace={activeWorkspace}
                monthLabel={monthLabel}
                hideAmounts={hideAmounts}
                recapNotifications={
                  recapTracker.autoEnabled
                    ? recapTracker.notifications.filter(
                        (n) => !recapTracker.dismissedIds.includes(n.id)
                      )
                    : []
                }
                onOpenRecap={handleOpenRecap}
                onDismissRecapNotification={handleDismissRecapNotification}
                onSelectTransaction={(tx) => {
                  setSelectedTx(tx);
                  setActivePage('spending');
                }}
                onOpenStory={(story) => setActiveStory(story)}
                onNavigate={(page) => setActivePage(page)}
                onUpdateTiles={handleUpdateTiles}
                onLogFamilyContribution={handleLogFamilyContribution}
                onQuickCreateClientInvoice={handleQuickCreateClientInvoice}
              />
            )}

            {activePage === 'wallet' && (
              <WalletView
                cards={activeState.cards}
                transactions={activeState.transactions}
                hideAmounts={hideAmounts}
                onToggleHide={() => setHideAmounts((v) => !v)}
                onAddCard={() => {
                  setEditingCard(null);
                  setActiveModal('addCard');
                }}
                onEditCard={(card) => {
                  setEditingCard(card);
                  setActiveModal('editCard');
                }}
                onDeleteCard={handleDeleteCard}
                onTransfer={handleTransfer}
                onSelectTransaction={(tx) => {
                  setSelectedTx(tx);
                  setActivePage('spending');
                }}
                onAddTransactionForCard={(cardName) => {
                  setPrefillTx({ cardName, type: 'expense' });
                  setActiveModal('addTx');
                }}
                onOpenPayLater={() => setActivePage('paylater')}
              />
            )}

            {activePage === 'paylater' && (
              <PayLaterView
                cards={activeState.cards}
                transactions={activeState.transactions}
                installments={activeState.installments || []}
                splitBills={activeState.splitBills || []}
                debtReceivables={activeState.debtReceivables || []}
                hideAmounts={hideAmounts}
                onToggleHide={() => setHideAmounts((v) => !v)}
                onAddPayLaterCard={() => {
                  setEditingCard(null);
                  setActiveModal('addCard');
                }}
                onEditCard={(card) => {
                  setEditingCard(card);
                  setActiveModal('editCard');
                }}
                onDeleteCard={handleDeleteCard}
                onAddInstallment={() => {
                  setEditingInstallment(null);
                  setActiveModal('addInstallment');
                }}
                onEditInstallment={(item) => {
                  setEditingInstallment(item);
                  setActiveModal('editInstallment');
                }}
                onPayInstallment={handlePayInstallment}
                onDeleteInstallment={handleDeleteInstallment}
                onAddSplitBill={() => {
                  setEditingSplitBill(null);
                  setActiveModal('addSplitBill');
                }}
                onEditSplitBill={(item) => {
                  setEditingSplitBill(item);
                  setActiveModal('editSplitBill');
                }}
                onToggleSplitParticipant={handleToggleSplitParticipant}
                onDeleteSplitBill={handleDeleteSplitBill}
                onAddDebtReceivable={() => {
                  setEditingDebtReceivable(null);
                  setActiveModal('addDebtReceivable');
                }}
                onEditDebtReceivable={(item) => {
                  setEditingDebtReceivable(item);
                  setActiveModal('editDebtReceivable');
                }}
                onPayDebtReceivable={handlePayDebtReceivable}
                onDeleteDebtReceivable={handleDeleteDebtReceivable}
              />
            )}

            {activePage === 'spending' && (
              <SpendingView
                transactions={activeState.transactions}
                hideAmounts={hideAmounts}
                onOpenBudget={() => setActivePage('budget')}
                onToggleBilled={handleToggleBilled}
                onDeleteTransaction={handleDeleteTransaction}
                onEditTransaction={(tx) => {
                  setEditingTx(tx);
                  setActiveModal('editTx');
                }}
                selectedTx={selectedTx}
                onSelectTx={setSelectedTx}
              />
            )}

            {activePage === 'budget' && (
              <BudgetView
                budgets={activeState.budgets}
                transactions={activeState.transactions}
                totalBudget={activeState.totalBudget}
                repeatBudgetMonthly={activeState.repeatBudgetMonthly}
                hideAmounts={hideAmounts}
                onUpdateBudgetCategory={handleUpdateBudgetCategory}
                onUpdateAllBudgets={handleUpdateAllBudgets}
                onAddExpenseForCategory={(category) => {
                  setPrefillTx({ category, type: 'expense' });
                  setActiveModal('addTx');
                }}
              />
            )}

            {activePage === 'bills' && (
              <BillsView
                bills={activeState.bills}
                fullState={activeState}
                hideAmounts={hideAmounts}
                onToggleHide={() => setHideAmounts((v) => !v)}
                dismissedAlerts={activeState.billChangeAlertsDismissed}
                onTogglePaid={handleToggleBillPaid}
                onUpdateBillAmount={handleUpdateBillAmount}
                onDismissAlert={handleDismissAlert}
                onEditBill={(bill) => {
                  setEditingBill(bill);
                  setActiveModal('editBill');
                }}
                onDeleteBill={handleDeleteBill}
                onAddBill={() => {
                  setEditingBill(null);
                  setActiveModal('addBill');
                }}
              />
            )}

            {(activePage === 'assets' || activePage === 'portfolio') && (
              <AssetsView
                mode={activePage === 'portfolio' ? 'portfolio' : 'assets'}
                assets={activeState.assets}
                hideAmounts={hideAmounts}
                onToggleHide={() => setHideAmounts((v) => !v)}
                onSwitchMode={(m) => setActivePage(m)}
                onAddAsset={() => {
                  setEditingAsset(null);
                  setActiveModal('addAsset');
                }}
                onEditAsset={(asset) => {
                  setEditingAsset(asset);
                  setActiveModal('editAsset');
                }}
                onDeleteAsset={handleDeleteAsset}
              />
            )}

            {activePage === 'goals' && (
              <GoalsView
                goals={activeState.goals}
                hideAmounts={hideAmounts}
                onToggleHide={() => setHideAmounts((v) => !v)}
                onAddGoal={() => {
                  setEditingGoal(null);
                  setActiveModal('addGoal');
                }}
                onEditGoal={(goal) => {
                  setEditingGoal(goal);
                  setActiveModal('editGoal');
                }}
                onContributeGoal={handleContributeGoal}
                onDeleteGoal={handleDeleteGoal}
              />
            )}

            {activePage === 'settings' && (
              <SettingsView
                state={activeState}
                activeWorkspace={activeWorkspace}
                workspaces={workspaces}
                user={user}
                demoMode={demoMode}
                darkMode={darkMode}
                activePage={activePage}
                userState={userState}
                demoState={demoState}
                syncing={syncing}
                lastSavedAt={lastSavedAt}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onToggleDemoMode={handleToggleDemoMode}
                onResetDemo={handleResetDemo}
                onFormatWorkspaceZero={handleFormatWorkspaceZero}
                onFormatAllDeviceZero={handleFormatAllDeviceZero}
                onLoginGoogle={handleLoginGoogle}
                onLogout={handleLogout}
                onSyncNow={handleSyncNow}
                onChangeStartPage={(page: ModulePage) => {
                  updateActiveState((prev) => ({ ...prev, startPage: page }));
                  if (canWriteCloud && user) {
                    void updateUserProfilePrefs(user.uid, { startPage: page });
                  }
                  notify(tx('Halaman awal disimpan', 'Start page saved'));
                }}
                onChangeCurrency={(currency: CurrencyCode) => {
                  updateActiveState((prev) => ({ ...prev, mainCurrency: currency }));
                  if (canWriteCloud && user) {
                    void updateUserProfilePrefs(user.uid, { mainCurrency: currency });
                  }
                  notify(tx('Mata uang utama diperbarui', 'Primary currency updated'));
                }}
                onImportState={handleImportState}
                onImportDeviceLog={handleImportDeviceLog}
                onNavigate={(page) => setActivePage(page)}
                onOpenWelcomeEntrance={() => setShowWelcomeEntrance(true)}
                onOpenAddWorkspace={() => setAddWorkspaceModalOpen(true)}
                recapAutoEnabled={recapTracker.autoEnabled}
                onToggleRecapAuto={handleToggleRecapAuto}
                onOpenPeriodRecap={(kind, periodKey) => handleOpenRecap(kind, periodKey)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Centered Left-Button Navigation Modal (iOS 26 Liquid Glass) */}
      {moduleMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModuleMenuOpen(false)}
        >
          <div
            className="ios26-glass w-full max-w-sm rounded-[32px] p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <FinLogLogo size="sm" showSubtitle subtitle={tx('Navigasi Modul', 'Modules')} />
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="inline-flex p-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setLang('id')}
                    className={`px-2 py-1 rounded-full transition ${
                      lang === 'id' ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2 py-1 rounded-full transition ${
                      lang === 'en' ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    EN
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setModuleMenuOpen(false)}
                  aria-label={tx('Tutup menu', 'Close menu')}
                  className="w-9 h-9 rounded-full bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Workspace Quick Bar */}
            <div className="rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-sky-600 dark:text-sky-400 truncate">
                  {activeWsMeta.label}
                </p>
                <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                  {activeWorkspace.name}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setModuleMenuOpen(false);
                    setShowWelcomeEntrance(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 whitespace-nowrap"
                >
                  {tx('Tukar Akun', 'Switch')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModuleMenuOpen(false);
                    setAddWorkspaceModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-bold whitespace-nowrap"
                >
                  + {tx('Akun', 'Acct')}
                </button>
              </div>
            </div>

            {/* Centered 2-column Navigation Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_MODULE_SWITCHER.map((item) => {
                const isSelected = activePage === item.page;
                return (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => {
                      setActivePage(item.page);
                      setModuleMenuOpen(false);
                    }}
                    className={`min-h-[48px] px-3 py-2.5 rounded-2xl flex items-center gap-2 text-left transition-all border ${
                      isSelected
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white shadow-md'
                        : 'bg-white/80 dark:bg-zinc-900/80 border-zinc-200/70 dark:border-zinc-800 text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="text-xs font-bold truncate">{PAGE_TITLES[lang][item.page]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom 3-Button Dock (Compact <= 10% viewport height) */}
      <div className="lg:hidden fixed bottom-4 inset-x-0 z-40 flex items-center justify-center gap-3 px-4 pointer-events-none">
        <button
          type="button"
          onClick={() => setModuleMenuOpen((o) => !o)}
          aria-label="Pilih modul"
          className="pointer-events-auto w-12 h-12 rounded-full ios26-glass shadow-lg flex items-center justify-center text-zinc-900 dark:text-white"
        >
          {moduleMenuOpen ? <X className="w-5 h-5" /> : currentMeta.icon}
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('quickMenu')}
          aria-label="Catat Cepat"
          className="pointer-events-auto w-14 h-14 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-xl flex items-center justify-center active:scale-95 transition"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => {
            setModuleMenuOpen(false);
            setActivePage('overview');
          }}
          aria-label="Ringkasan"
          className={`pointer-events-auto w-12 h-12 rounded-full border shadow-lg backdrop-blur-md flex items-center justify-center transition ${
            activePage === 'overview'
              ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900'
              : 'ios26-glass text-zinc-900 dark:text-white'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
        </button>
      </div>

      {/* Add Account Modal */}
      <AddWorkspaceModal
        open={addWorkspaceModalOpen}
        onClose={() => setAddWorkspaceModalOpen(false)}
        onCreate={handleCreateWorkspace}
      />

      {/* Dark-Mode Insight Story Modal */}
      <InsightStoryModal
        storyId={activeStory}
        onClose={() => setActiveStory(null)}
        onSelectStory={(id) => setActiveStory(id)}
        state={activeState}
        monthLabel={monthLabel}
      />

      {/* Automated Monthly & Annual Financial Recap Infographic Modal */}
      <PeriodRecapModal
        open={recapModal.open}
        initialKind={recapModal.kind}
        initialPeriodKey={recapModal.periodKey}
        state={activeState}
        workspaceName={activeWorkspace.name}
        hideAmounts={hideAmounts}
        onClose={() => setRecapModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Quick Add & Edit Modals */}
      <QuickAddModals
        activeModal={activeModal}
        onClose={() => {
          setActiveModal(null);
          setEditingTx(null);
          setEditingCard(null);
          setEditingBill(null);
          setEditingAsset(null);
          setEditingGoal(null);
          setEditingInstallment(null);
          setEditingSplitBill(null);
          setEditingDebtReceivable(null);
          setPrefillTx(null);
        }}
        onOpenModal={(m) => setActiveModal(m)}
        cards={activeState.cards}
        expenseCategories={activeState.expenseCategories}
        incomeCategories={activeState.incomeCategories}
        prefillTx={prefillTx}
        editingTx={editingTx}
        editingCard={editingCard}
        editingBill={editingBill}
        editingAsset={editingAsset}
        editingGoal={editingGoal}
        editingInstallment={editingInstallment}
        editingSplitBill={editingSplitBill}
        editingDebtReceivable={editingDebtReceivable}
        onSaveTransaction={handleSaveTransaction}
        onSaveCard={handleSaveCard}
        onSaveBill={handleSaveBill}
        onSaveAsset={handleSaveAsset}
        onSaveGoal={handleSaveGoal}
        onSaveInstallment={handleSaveInstallment}
        onSaveSplitBill={handleSaveSplitBill}
        onSaveDebtReceivable={handleSaveDebtReceivable}
        onAddCategory={handleAddCategory}
      />

      {/* Subtle Toast */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold shadow-xl whitespace-nowrap">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <FinLogApp />
      </LanguageProvider>
    </ErrorBoundary>
  );
}
