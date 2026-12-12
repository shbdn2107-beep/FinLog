import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type {
  AssetItem,
  BillItem,
  BudgetCategoryItem,
  CardAccount,
  CurrencyCode,
  FinanceState,
  GoalItem,
  ModulePage,
  TransactionItem,
} from '../types/finance';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  defaults: {
    mainCurrency: CurrencyCode;
    startPage: ModulePage;
    totalBudget: number;
    repeatBudgetMonthly: boolean;
    demoMode: boolean;
  }
) {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        displayName: (displayName || 'Pengguna KasKu').slice(0, 120),
        mainCurrency: defaults.mainCurrency,
        startPage: defaults.startPage,
        totalBudget: defaults.totalBudget,
        repeatBudgetMonthly: defaults.repeatBudgetMonthly,
        demoMode: defaults.demoMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfilePrefs(
  uid: string,
  patch: Partial<{
    displayName: string;
    mainCurrency: CurrencyCode;
    startPage: ModulePage;
    totalBudget: number;
    repeatBudgetMonthly: boolean;
    demoMode: boolean;
  }>
) {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  const safeStartPage =
    patch.startPage && ['overview', 'wallet', 'spending', 'bills', 'assets', 'goals'].includes(patch.startPage)
      ? patch.startPage
      : undefined;
  const safePatch = {
    ...patch,
    ...(patch.startPage ? { startPage: safeStartPage || 'overview' } : {}),
  };
  try {
    await setDoc(
      userRef,
      {
        ...safePatch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserFinanceFromFirestore(
  uid: string
): Promise<Partial<FinanceState> | null> {
  const userPath = `users/${uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) return null;

    const loadSub = async <T>(sub: string): Promise<T[]> => {
      const p = `users/${uid}/${sub}`;
      try {
        const q = query(collection(db, p), where('ownerId', '==', uid), limit(100));
        const res = await getDocs(q);
        return res.docs.map((d) => ({ ...d.data(), id: d.id } as T));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    };

    const [cards, transactions, bills, budgetsRaw, goals, assets] = await Promise.all([
      loadSub<CardAccount>('cards'),
      loadSub<TransactionItem>('transactions'),
      loadSub<BillItem>('bills'),
      loadSub<BudgetCategoryItem>('budgets'),
      loadSub<GoalItem>('goals'),
      loadSub<AssetItem>('assets'),
    ]);

    const profile = userSnap.data();
    return {
      cards,
      transactions,
      bills,
      budgets: budgetsRaw,
      goals,
      assets,
      totalBudget: typeof profile.totalBudget === 'number' ? profile.totalBudget : 34000000,
      repeatBudgetMonthly: Boolean(profile.repeatBudgetMonthly),
      mainCurrency: (profile.mainCurrency as CurrencyCode) || 'IDR',
      startPage: (profile.startPage as ModulePage) || 'overview',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function saveCardToFirestore(uid: string, card: CardAccount) {
  const id = sanitizeId(card.id);
  const path = `users/${uid}/cards/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'cards', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: card.name.slice(0, 100),
      bank: card.bank.slice(0, 60),
      type: card.type === 'paylater' ? 'credit' : card.type,
      balance: Number(card.balance) || 0,
      limitAmount: Math.max(0, Number(card.limitAmount) || 0),
      startOfMonthBalance: Number(card.startOfMonthBalance) || 0,
      currency: card.currency.slice(0, 10),
      themeVariant: card.themeVariant.slice(0, 40),
      interestRate: Number(card.interestRate ?? 0),
      taxRate: Number(card.taxRate ?? 20),
      monthlyFee: Number(card.monthlyFee ?? 0),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCardFromFirestore(uid: string, cardId: string) {
  const id = sanitizeId(cardId);
  const path = `users/${uid}/cards/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cards', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTransactionToFirestore(uid: string, tx: TransactionItem) {
  const id = sanitizeId(tx.id);
  const path = `users/${uid}/transactions/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'transactions', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      type: tx.type,
      amount: Math.max(0, Number(tx.amount) || 0),
      title: tx.title.slice(0, 120),
      category: tx.category.slice(0, 60),
      subcategory: (tx.subcategory || '').slice(0, 60),
      cardId: (tx.cardId || '').slice(0, 128),
      cardName: tx.cardName.slice(0, 100),
      dateISO: tx.dateISO.slice(0, 40),
      status: tx.status,
      source: tx.source === 'PAYLATER' ? 'MANUAL' : tx.source,
      cashback: Number(tx.cashback ?? 0),
      pointsEarned: Number(tx.pointsEarned ?? 0),
      adminFee: Number(tx.adminFee ?? 0),
      reimbursed: Boolean(tx.reimbursed),
      excludeFromSpending: Boolean(tx.excludeFromSpending),
      repeat: (tx.repeat || 'Tidak berulang').slice(0, 30),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTransactionFromFirestore(uid: string, txId: string) {
  const id = sanitizeId(txId);
  const path = `users/${uid}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBillToFirestore(uid: string, bill: BillItem) {
  const id = sanitizeId(bill.id);
  const path = `users/${uid}/bills/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'bills', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: bill.name.slice(0, 100),
      category: bill.category.slice(0, 60),
      amount: Math.max(0, Number(bill.amount) || 0),
      dueDay: Math.min(31, Math.max(1, Math.round(bill.dueDay))),
      dueMonth: Math.min(12, Math.max(1, Math.round(bill.dueMonth ?? 12))),
      frequency: bill.frequency,
      isPaid: Boolean(bill.isPaid),
      autoDebit: Boolean(bill.autoDebit),
      platform: bill.platform.slice(0, 60),
      cardName: bill.cardName.slice(0, 100),
      colorTheme: bill.colorTheme.slice(0, 30),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBillFromFirestore(uid: string, billId: string) {
  const id = sanitizeId(billId);
  const path = `users/${uid}/bills/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bills', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBudgetToFirestore(uid: string, budget: BudgetCategoryItem) {
  const id = sanitizeId(budget.id);
  const path = `users/${uid}/budgets/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'budgets', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      category: budget.category.slice(0, 60),
      monthlyLimit: Math.max(0, Number(budget.monthlyLimit) || 0),
      rollOver: Boolean(budget.rollOver),
      carryOverspending: Boolean(budget.carryOverspending),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveGoalToFirestore(uid: string, goal: GoalItem) {
  const id = sanitizeId(goal.id);
  const path = `users/${uid}/goals/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'goals', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: goal.name.slice(0, 100),
      subtitle: (goal.subtitle || '').slice(0, 120),
      savedAmount: Math.max(0, Number(goal.savedAmount) || 0),
      targetAmount: Math.max(1, Number(goal.targetAmount) || 1),
      monthlyPlan: Math.max(0, Number(goal.monthlyPlan) || 0),
      targetDateLabel: goal.targetDateLabel.slice(0, 40),
      colorTheme: goal.colorTheme.slice(0, 30),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAssetToFirestore(uid: string, asset: AssetItem) {
  const id = sanitizeId(asset.id);
  const path = `users/${uid}/assets/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'assets', id);
    const existing = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: asset.name.slice(0, 100),
      group: asset.group,
      currencyCode: asset.currencyCode.slice(0, 10),
      nativeAmount: Number(asset.nativeAmount) || 0,
      valueIdr: Number(asset.valueIdr) || 0,
      investedIdr: Number(asset.investedIdr ?? asset.valueIdr) || 0,
      holdingsCount: Math.max(1, Math.round(asset.holdingsCount ?? 1)),
      colorTheme: asset.colorTheme.slice(0, 30),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existing.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncSnapshotToFirestore(uid: string, state: FinanceState, displayName: string) {
  const allowedStartPage = ['overview', 'wallet', 'spending', 'bills', 'assets', 'goals'].includes(state.startPage)
    ? state.startPage
    : 'overview';
  await ensureUserProfile(uid, displayName, {
    mainCurrency: state.mainCurrency,
    startPage: allowedStartPage,
    totalBudget: state.totalBudget,
    repeatBudgetMonthly: state.repeatBudgetMonthly,
    demoMode: false,
  });

  const batch = writeBatch(db);
  // Seed/sync compactly up to 10 items per collection in initial cloud sync
  for (const card of state.cards.slice(0, 10)) {
    const id = sanitizeId(card.id);
    batch.set(doc(db, 'users', uid, 'cards', id), {
      ownerId: uid,
      name: card.name.slice(0, 100),
      bank: card.bank.slice(0, 60),
      type: card.type === 'paylater' ? 'credit' : card.type,
      balance: card.balance,
      limitAmount: card.limitAmount,
      startOfMonthBalance: card.startOfMonthBalance,
      currency: card.currency,
      themeVariant: card.themeVariant,
      interestRate: card.interestRate ?? 0,
      taxRate: card.taxRate ?? 20,
      monthlyFee: card.monthlyFee ?? 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const tx of state.transactions.slice(0, 10)) {
    const id = sanitizeId(tx.id);
    batch.set(doc(db, 'users', uid, 'transactions', id), {
      ownerId: uid,
      type: tx.type,
      amount: tx.amount,
      title: tx.title.slice(0, 120),
      category: tx.category.slice(0, 60),
      subcategory: (tx.subcategory || '').slice(0, 60),
      cardId: (tx.cardId || '').slice(0, 128),
      cardName: tx.cardName.slice(0, 100),
      dateISO: tx.dateISO.slice(0, 40),
      status: tx.status,
      source: tx.source === 'PAYLATER' ? 'MANUAL' : tx.source,
      cashback: tx.cashback ?? 0,
      pointsEarned: tx.pointsEarned ?? 0,
      adminFee: tx.adminFee ?? 0,
      reimbursed: Boolean(tx.reimbursed),
      excludeFromSpending: Boolean(tx.excludeFromSpending),
      repeat: tx.repeat || 'Tidak berulang',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const bill of state.bills.slice(0, 10)) {
    const id = sanitizeId(bill.id);
    batch.set(doc(db, 'users', uid, 'bills', id), {
      ownerId: uid,
      name: bill.name.slice(0, 100),
      category: bill.category.slice(0, 60),
      amount: bill.amount,
      dueDay: bill.dueDay,
      dueMonth: bill.dueMonth ?? 12,
      frequency: bill.frequency,
      isPaid: bill.isPaid,
      autoDebit: bill.autoDebit,
      platform: bill.platform.slice(0, 60),
      cardName: bill.cardName.slice(0, 100),
      colorTheme: bill.colorTheme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const budget of state.budgets.slice(0, 10)) {
    const id = sanitizeId(budget.id);
    batch.set(doc(db, 'users', uid, 'budgets', id), {
      ownerId: uid,
      category: budget.category.slice(0, 60),
      monthlyLimit: budget.monthlyLimit,
      rollOver: budget.rollOver,
      carryOverspending: budget.carryOverspending,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const goal of state.goals.slice(0, 10)) {
    const id = sanitizeId(goal.id);
    batch.set(doc(db, 'users', uid, 'goals', id), {
      ownerId: uid,
      name: goal.name.slice(0, 100),
      subtitle: (goal.subtitle || '').slice(0, 120),
      savedAmount: goal.savedAmount,
      targetAmount: goal.targetAmount,
      monthlyPlan: goal.monthlyPlan,
      targetDateLabel: goal.targetDateLabel.slice(0, 40),
      colorTheme: goal.colorTheme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const asset of state.assets.slice(0, 10)) {
    const id = sanitizeId(asset.id);
    batch.set(doc(db, 'users', uid, 'assets', id), {
      ownerId: uid,
      name: asset.name.slice(0, 100),
      group: asset.group,
      currencyCode: asset.currencyCode,
      nativeAmount: asset.nativeAmount,
      valueIdr: asset.valueIdr,
      investedIdr: asset.investedIdr ?? asset.valueIdr,
      holdingsCount: asset.holdingsCount ?? 1,
      colorTheme: asset.colorTheme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/batchSync`);
  }
}
