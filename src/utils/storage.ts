import type { FinanceState, ModulePage, WorkspaceAccount } from '../types/finance';

const IDB_NAME = 'kasku_device_storage';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';

export const LS_KEYS = {
  demoMode: 'kasku_demo_v2',
  demoState: 'kasku_demo_state_v2',
  userState: 'kasku_user_state_v2',
  darkMode: 'kasku_dark_v2',
  lastPage: 'kasku_last_page_v2',
  lastSavedAt: 'kasku_last_saved_v2',
  workspaces: 'finlog_workspaces_v1',
  activeWorkspaceId: 'finlog_active_workspace_v1',
  hasEnteredApp: 'finlog_entered_app_v1',
  recapTracker: 'finlog_recap_tracker_v1',
} as const;

export function normalizeFinanceState(
  raw: Partial<FinanceState> | null | undefined,
  fallback: FinanceState
): FinanceState {
  if (!raw) return JSON.parse(JSON.stringify(fallback)) as FinanceState;

  const cards = (raw.cards ?? fallback.cards).map((c) => ({
    ...c,
    type: ((c.type as string) === 'credit' ? 'paylater' : c.type) as FinanceState['cards'][number]['type'],
    history: Array.isArray(c.history) ? c.history : [],
  }));

  const bills = (raw.bills ?? fallback.bills).map((b) => ({
    ...b,
    history: Array.isArray(b.history) ? b.history : [],
  }));

  const assets = (raw.assets ?? fallback.assets).map((a) => ({
    ...a,
    history: Array.isArray(a.history) ? a.history : [],
  }));

  const goals = (raw.goals ?? fallback.goals).map((g) => ({
    ...g,
    kind: g.kind || (g.name.toLowerCase().includes('kantung') ? 'pocket' : 'goal'),
    history: Array.isArray(g.history) ? g.history : [],
  }));

  return {
    ...JSON.parse(JSON.stringify(fallback)),
    ...raw,
    cards,
    bills,
    assets,
    goals,
    installments: Array.isArray(raw.installments) ? raw.installments : fallback.installments,
    splitBills: Array.isArray(raw.splitBills) ? raw.splitBills : fallback.splitBills,
    debtReceivables: Array.isArray(raw.debtReceivables)
      ? raw.debtReceivables
      : fallback.debtReceivables,
    netWorthTimeline:
      Array.isArray(raw.netWorthTimeline) && raw.netWorthTimeline.length > 0
        ? raw.netWorthTimeline
        : fallback.netWorthTimeline,
    overviewTiles:
      Array.isArray(raw.overviewTiles) && raw.overviewTiles.length > 0
        ? raw.overviewTiles
        : fallback.overviewTiles,
    budgets: Array.isArray(raw.budgets) ? raw.budgets : fallback.budgets,
    startPage: ((raw.startPage as string) === 'credit' ? 'paylater' : raw.startPage) || fallback.startPage,
  };
}

export function normalizeWorkspaces(
  rawList: Partial<WorkspaceAccount>[] | null | undefined,
  defaultWorkspaces: WorkspaceAccount[],
  emptyFallback: FinanceState
): WorkspaceAccount[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return JSON.parse(JSON.stringify(defaultWorkspaces)) as WorkspaceAccount[];
  }
  return rawList.map((ws, idx) => {
    const template = defaultWorkspaces.find((d) => d.id === ws.id);
    const fallbackState = template?.state ?? emptyFallback;
    return {
      id: ws.id || `ws_${idx}_${Date.now()}`,
      name: ws.name || template?.name || 'Akun Keuangan',
      category: ws.category || 'personal',
      accentColor: ws.accentColor || template?.accentColor || 'sky',
      description: ws.description ?? template?.description,
      createdAtISO: ws.createdAtISO || '2026-12-01',
      personalFocus: ws.personalFocus ?? template?.personalFocus,
      members: Array.isArray(ws.members) ? ws.members : template?.members,
      businessName: ws.businessName ?? template?.businessName,
      businessTaxId: ws.businessTaxId ?? template?.businessTaxId,
      invoicePrefix: ws.invoicePrefix ?? template?.invoicePrefix,
      state: normalizeFinanceState(ws.state, fallbackState),
    };
  });
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveToIndexedDB<T>(key: string, value: T): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadFromIndexedDB<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function clearAllDeviceStorage(): Promise<void> {
  try {
    Object.values(LS_KEYS).forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem('kasku_demo_v1');
    localStorage.removeItem('kasku_dark_v1');
    localStorage.removeItem('kasku_user_state_v1');
    localStorage.removeItem('finlog_lang_v1');
  } catch {
    // ignore
  }

  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function loadSyncState(
  lsKey: string,
  fallback: FinanceState,
  legacyKey?: string
): FinanceState {
  try {
    const raw = localStorage.getItem(lsKey) ?? (legacyKey ? localStorage.getItem(legacyKey) : null);
    if (raw) {
      return normalizeFinanceState(JSON.parse(raw) as Partial<FinanceState>, fallback);
    }
  } catch {
    // ignore corrupted local storage
  }
  return normalizeFinanceState(null, fallback);
}

export function persistStateToDevice(lsKey: string, state: FinanceState): string {
  const timestamp = new Date().toISOString();
  try {
    localStorage.setItem(lsKey, JSON.stringify(state));
    localStorage.setItem(LS_KEYS.lastSavedAt, timestamp);
  } catch {
    // localStorage quota fallback -> IndexedDB handles large payloads
  }
  void saveToIndexedDB(lsKey, state);
  return timestamp;
}

export function loadWorkspacesSync(
  defaultWorkspaces: WorkspaceAccount[],
  emptyFallback: FinanceState,
  legacyPersonalState?: FinanceState
): WorkspaceAccount[] {
  try {
    const raw = localStorage.getItem(LS_KEYS.workspaces);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceAccount>[];
      return normalizeWorkspaces(parsed, defaultWorkspaces, emptyFallback);
    }
  } catch {
    // ignore
  }
  const initial = JSON.parse(JSON.stringify(defaultWorkspaces)) as WorkspaceAccount[];
  if (legacyPersonalState && (legacyPersonalState.cards.length > 0 || legacyPersonalState.transactions.length > 0)) {
    const idx = initial.findIndex((w) => w.category === 'personal');
    if (idx >= 0) {
      initial[idx] = { ...initial[idx], state: normalizeFinanceState(legacyPersonalState, initial[idx].state) };
    }
  }
  return initial;
}

export function persistWorkspacesToDevice(workspaces: WorkspaceAccount[], activeId: string): string {
  const timestamp = new Date().toISOString();
  try {
    localStorage.setItem(LS_KEYS.workspaces, JSON.stringify(workspaces));
    localStorage.setItem(LS_KEYS.activeWorkspaceId, activeId);
    localStorage.setItem(LS_KEYS.lastSavedAt, timestamp);
  } catch {
    // fallback to IDB
  }
  void saveToIndexedDB(LS_KEYS.workspaces, workspaces);
  void saveToIndexedDB(LS_KEYS.activeWorkspaceId, activeId);
  return timestamp;
}

export function loadLastOpenedPage(fallback: ModulePage): ModulePage {
  try {
    const saved = localStorage.getItem(LS_KEYS.lastPage) as ModulePage | null;
    if (saved) return saved;
  } catch {
    // ignore
  }
  return fallback;
}

export function saveLastOpenedPage(page: ModulePage): void {
  try {
    localStorage.setItem(LS_KEYS.lastPage, page);
  } catch {
    // ignore
  }
  void saveToIndexedDB(LS_KEYS.lastPage, page);
}

export interface DeviceLogSummary {
  workspaceCount: number;
  cardsCount: number;
  transactionsCount: number;
  billsCount: number;
  installmentsCount: number;
  splitBillsCount: number;
  debtReceivablesCount: number;
  goalsCount: number;
  assetsCount: number;
  estimatedKb: number;
}

export function getDeviceStorageSummary(workspaces: WorkspaceAccount[]): DeviceLogSummary {
  let estimatedBytes = 0;
  try {
    Object.values(LS_KEYS).forEach((k) => {
      const v = localStorage.getItem(k);
      if (v) estimatedBytes += v.length * 2;
    });
  } catch {
    // ignore
  }

  return workspaces.reduce<DeviceLogSummary>(
    (acc, ws) => {
      const s = ws.state;
      acc.cardsCount += s.cards.length;
      acc.transactionsCount += s.transactions.length;
      acc.billsCount += s.bills.length;
      acc.installmentsCount += (s.installments || []).length;
      acc.splitBillsCount += (s.splitBills || []).length;
      acc.debtReceivablesCount += (s.debtReceivables || []).length;
      acc.goalsCount += s.goals.length;
      acc.assetsCount += s.assets.length;
      return acc;
    },
    {
      workspaceCount: workspaces.length,
      cardsCount: 0,
      transactionsCount: 0,
      billsCount: 0,
      installmentsCount: 0,
      splitBillsCount: 0,
      debtReceivablesCount: 0,
      goalsCount: 0,
      assetsCount: 0,
      estimatedKb: Math.max(1, Math.round(estimatedBytes / 1024)),
    }
  );
}

export interface DeviceLogBundle {
  app: 'FinLog';
  format: 'finlog-device-log';
  version: 2;
  exportedAt: string;
  activeWorkspaceId: string;
  demoMode: boolean;
  darkMode: boolean;
  language?: 'id' | 'en';
  lastPage: ModulePage;
  lastSavedAt?: string;
  workspaces: WorkspaceAccount[];
  userState?: FinanceState;
  demoState?: FinanceState;
}

export function buildDeviceLogBundle(params: {
  workspaces: WorkspaceAccount[];
  activeWorkspaceId: string;
  demoMode: boolean;
  darkMode: boolean;
  language: 'id' | 'en';
  lastPage: ModulePage;
  lastSavedAt?: string;
  userState: FinanceState;
  demoState: FinanceState;
}): DeviceLogBundle {
  return {
    app: 'FinLog',
    format: 'finlog-device-log',
    version: 2,
    exportedAt: new Date().toISOString(),
    activeWorkspaceId: params.activeWorkspaceId,
    demoMode: params.demoMode,
    darkMode: params.darkMode,
    language: params.language,
    lastPage: params.lastPage,
    lastSavedAt: params.lastSavedAt,
    workspaces: params.workspaces,
    userState: params.userState,
    demoState: params.demoState,
  };
}

export function isDeviceLogBundle(raw: unknown): raw is DeviceLogBundle {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Partial<DeviceLogBundle>;
  return (
    obj.format === 'finlog-device-log' &&
    Array.isArray(obj.workspaces) &&
    obj.workspaces.length > 0
  );
}
