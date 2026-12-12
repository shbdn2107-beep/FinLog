import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  Briefcase,
  ChevronRight,
  Cloud,
  CreditCard,
  Download,
  Flag,
  Globe,
  HardDrive,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CurrencyCode, FinanceState, ModulePage, WorkspaceAccount } from '../types/finance';
import { WORKSPACE_CATEGORY_META } from '../data/workspaceTemplates';
import { useLanguage } from '../utils/i18n';
import { getMonthKey, getPreviousMonthKey, type RecapPeriodKind } from '../utils/periodRecap';
import {
  buildDeviceLogBundle,
  getDeviceStorageSummary,
  isDeviceLogBundle,
  LS_KEYS,
  type DeviceLogBundle,
} from '../utils/storage';

interface SettingsViewProps {
  state: FinanceState;
  activeWorkspace?: WorkspaceAccount;
  workspaces?: WorkspaceAccount[];
  user: User | null;
  demoMode: boolean;
  darkMode: boolean;
  activePage: ModulePage;
  userState: FinanceState;
  demoState: FinanceState;
  syncing: boolean;
  lastSavedAt?: string;
  onToggleDarkMode: () => void;
  onToggleDemoMode: (next: boolean) => void;
  onResetDemo?: () => void;
  onFormatWorkspaceZero?: () => void;
  onFormatAllDeviceZero?: () => Promise<void> | void;
  onLoginGoogle: () => void;
  onLogout: () => void;
  onSyncNow: () => void;
  onChangeStartPage: (page: ModulePage) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onImportState: (imported: Partial<FinanceState>) => void;
  onImportDeviceLog?: (bundle: DeviceLogBundle) => void;
  onNavigate: (page: ModulePage) => void;
  onOpenWelcomeEntrance?: () => void;
  onOpenAddWorkspace?: () => void;
  recapAutoEnabled?: boolean;
  onToggleRecapAuto?: () => void;
  onOpenPeriodRecap?: (kind: RecapPeriodKind, periodKey: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  activeWorkspace,
  workspaces = [],
  user,
  demoMode,
  darkMode,
  activePage,
  userState,
  demoState,
  syncing,
  lastSavedAt,
  onToggleDarkMode,
  onToggleDemoMode,
  onResetDemo,
  onFormatWorkspaceZero,
  onFormatAllDeviceZero,
  onLoginGoogle,
  onLogout,
  onSyncNow,
  onChangeStartPage,
  onChangeCurrency,
  onImportState,
  onImportDeviceLog,
  onNavigate,
  onOpenWelcomeEntrance,
  onOpenAddWorkspace,
  recapAutoEnabled = true,
  onToggleRecapAuto,
  onOpenPeriodRecap,
}) => {
  const { lang, setLang, tx } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [resetModalMode, setResetModalMode] = useState<'active' | 'all' | null>(null);
  const [formatting, setFormatting] = useState(false);

  const deviceSummary = useMemo(
    () => getDeviceStorageSummary(workspaces),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workspaces, lastSavedAt]
  );

  const savedLabel = (() => {
    const raw = lastSavedAt || (typeof window !== 'undefined' ? localStorage.getItem(LS_KEYS.lastSavedAt) : null);
    if (!raw) return tx('Otomatis aktif', 'Auto-save active');
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return tx('Otomatis aktif', 'Auto-save active');
    return d.toLocaleTimeString(lang === 'en' ? 'en-US' : 'id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  })();

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((prev) => (prev === msg ? null : prev)), 3000);
  };

  const handleExportDeviceLog = () => {
    const bundle = buildDeviceLogBundle({
      workspaces,
      activeWorkspaceId: activeWorkspace?.id || workspaces[0]?.id || '',
      demoMode,
      darkMode,
      language: lang,
      lastPage: activePage,
      lastSavedAt,
      userState,
      demoState,
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finlog-device-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(
      tx(
        'Log perangkat FinLog (.json) berhasil diekspor.',
        'FinLog device log (.json) exported successfully.'
      )
    );
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (isDeviceLogBundle(parsed) && onImportDeviceLog) {
          onImportDeviceLog(parsed);
          if (parsed.language === 'id' || parsed.language === 'en') {
            setLang(parsed.language);
          }
          showNotice(
            tx(
              `Log perangkat (${parsed.workspaces.length} akun) berhasil dipulihkan.`,
              `Device log (${parsed.workspaces.length} accounts) restored.`
            )
          );
        } else {
          onImportState(parsed as Partial<FinanceState>);
          showNotice(tx('Data akun berhasil diimpor.', 'Account data imported successfully.'));
        }
      } catch {
        showNotice(tx('File JSON log tidak valid.', 'Invalid JSON log file.'));
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const confirmFormatReset = async () => {
    if (!resetModalMode) return;
    setFormatting(true);
    try {
      if (resetModalMode === 'active' && onFormatWorkspaceZero) {
        onFormatWorkspaceZero();
        showNotice(
          tx(
            'Akun aktif telah diformat bersih dari 0.',
            'Active account formatted cleanly from 0.'
          )
        );
      } else if (resetModalMode === 'all' && onFormatAllDeviceZero) {
        await onFormatAllDeviceZero();
        showNotice(
          tx(
            'Seluruh data di perangkat berhasil diformat dari 0.',
            'All device data formatted cleanly from 0.'
          )
        );
      }
      setResetModalMode(null);
    } finally {
      setFormatting(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-2xl bg-emerald-600 text-white px-4 py-3 text-xs font-bold">
          {feedback}
        </div>
      )}

      {/* FinLog Multi-Account Management */}
      {activeWorkspace && (
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white px-1">
            {tx('Ruang Akun FinLog', 'FinLog Workspaces')}
          </h3>
          <div className="kasku-card p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
                {WORKSPACE_CATEGORY_META[activeWorkspace.category].label}
              </p>
              <p className="text-sm font-extrabold text-zinc-900 dark:text-white truncate">
                {activeWorkspace.name} · {workspaces.length} {tx('akun tersimpan', 'saved accounts')}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {onOpenWelcomeEntrance && (
                <button
                  type="button"
                  onClick={onOpenWelcomeEntrance}
                  className="px-3.5 py-2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 whitespace-nowrap"
                >
                  {tx('Tukar Akun', 'Switch Account')}
                </button>
              )}
              {onOpenAddWorkspace && (
                <button
                  type="button"
                  onClick={onOpenAddWorkspace}
                  className="px-3.5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap"
                >
                  + {tx('Tambah Akun', 'Add Account')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Account & Cloud Sync Section */}
      <div className="space-y-2">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white px-1">
          {tx('Sinkronisasi Cloud & Mode', 'Cloud Sync & Mode')}
        </h3>
        <div className="kasku-card p-4 space-y-3">
          {user ? (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-xs text-emerald-600 font-medium">
                  {tx('Terhubung ke Firebase Cloud', 'Connected to Firebase Cloud')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncing}
                  className="px-3.5 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? tx('Menyimpan...', 'Syncing...') : tx('Sinkronkan', 'Sync Now')}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label={tx('Keluar akun', 'Log out')}
                  className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-rose-600"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  {tx('Masuk dengan Google', 'Sign in with Google')}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {tx(
                    'Simpan & sinkronkan data keuangan Anda di cloud.',
                    'Save and sync your financial records across devices.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onLoginGoogle}
                className="px-4 py-2.5 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {tx('Masuk', 'Sign In')}
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                {tx('Mode Multi-Akun / Demo', 'Multi-Account / Demo Mode')}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {tx(
                  'Data akun & catatan pribadi otomatis tersimpan di penyimpanan perangkat Anda.',
                  'Account records auto-save directly to your device storage.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {demoMode && onResetDemo && (
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    showNotice(
                      tx('Data bawaan dipulihkan ke setelan awal.', 'Starter demo data restored.')
                    );
                  }}
                  title={tx('Pulihkan Data Demo', 'Restore Starter Demo')}
                  className="px-2.5 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  {tx('Reset Demo', 'Reset Demo')}
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={demoMode}
                onClick={() => onToggleDemoMode(!demoMode)}
                className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                  demoMode
                    ? 'bg-emerald-600 justify-end'
                    : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Data Log & Device Storage Management */}
      <div className="space-y-2">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white px-1">
          {tx('Log Perangkat, Ekspor & Impor', 'Device Logs, Export & Import')}
        </h3>
        <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
                <Download className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-900 dark:text-white block">
                  {tx('Ekspor & Impor Log Perangkat', 'Export & Import Device Log')}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tx(
                    'Cadangkan semua akun, transaksi, kartu & pengaturan ke file JSON.',
                    'Backup all accounts, transactions, cards & preferences to JSON.'
                  )}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportDeviceLog}
                className="px-3 py-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                {tx('Ekspor Log', 'Export Log')}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Upload className="w-3 h-3" />
                {tx('Impor Log', 'Import Log')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="px-4 py-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white block">
                    {tx('Autosave Penyimpanan Internal', 'Internal Device Autosave')}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    LocalStorage + IndexedDB ({savedLabel}) · ~{deviceSummary.estimatedKb} KB
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 whitespace-nowrap">
                <Cloud className="w-3.5 h-3.5" />
                {user ? tx('Perangkat & Cloud', 'Device & Cloud') : tx('Aktif Offline', 'Offline Ready')}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {[
                { label: tx('Akun', 'Accounts'), val: deviceSummary.workspaceCount },
                { label: tx('Transaksi', 'Txns'), val: deviceSummary.transactionsCount },
                { label: tx('Kartu', 'Cards'), val: deviceSummary.cardsCount },
                { label: tx('Cicilan', 'Installm.'), val: deviceSummary.installmentsCount },
                { label: tx('Utang/Ptg', 'Debts'), val: deviceSummary.debtReceivablesCount },
                { label: tx('Kantung', 'Goals'), val: deviceSummary.goalsCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 px-2 py-2"
                >
                  <p className="text-[10px] font-semibold text-zinc-500 truncate">{stat.label}</p>
                  <p className="text-sm font-extrabold text-zinc-900 dark:text-white tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap bg-rose-50/40 dark:bg-rose-950/15">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-bold text-rose-700 dark:text-rose-400 block">
                  {tx('Reset / Format Data dari 0', 'Reset / Format Data from 0')}
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  {tx(
                    'Hapus transaksi, kartu, anggaran & catatan untuk memulai benar-benar dari nol.',
                    'Clear transactions, cards, budgets & records to start fresh from zero.'
                  )}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => setResetModalMode('active')}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold whitespace-nowrap"
              >
                {tx('Kosongkan Akun Ini', 'Reset This Account')}
              </button>
              <button
                type="button"
                onClick={() => setResetModalMode('all')}
                className="px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold whitespace-nowrap"
              >
                {tx('Format Total (0)', 'Format All (0)')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Categories & Cards Overview */}
      <div className="space-y-2">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white px-1">
          {tx('Kategori & Daftar Kartu', 'Categories & Cards')}
        </h3>
        <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowDown className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Kategori Pemasukan', 'Income Categories')}
              </span>
            </div>
            <span className="text-xs text-zinc-500 shrink-0 tabular-nums">
              {state.incomeCategories.length} {tx('kategori', 'items')}
            </span>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center shrink-0">
                <ArrowUp className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Kategori Pengeluaran', 'Expense Categories')}
              </span>
            </div>
            <span className="text-xs text-zinc-500 shrink-0 tabular-nums">
              {state.expenseCategories.length} {tx('kategori', 'items')}
            </span>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Kategori Aset', 'Asset Categories')}
              </span>
            </div>
            <span className="text-xs text-zinc-500 shrink-0 tabular-nums">
              {state.assetCategories.length} {tx('kategori', 'items')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Daftar Kartu', 'Cards & Accounts')}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Preferences */}
      <div className="space-y-2">
        <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white px-1">
          {tx('Preferensi & Bahasa', 'Preferences & Language')}
        </h3>
        <div className="kasku-card divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-900 dark:text-white block truncate">
                  {tx('Bahasa Aplikasi', 'App Language')}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'id' ? 'Bahasa Indonesia aktif' : 'English mode active'}
                </span>
              </div>
            </div>
            <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  lang === 'id'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  lang === 'en'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-pink-50 dark:bg-pink-950/50 text-pink-600 flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Tampilan Gelap', 'Dark Appearance')}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={onToggleDarkMode}
              className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                darkMode
                  ? 'bg-purple-700 justify-end'
                  : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
                <Flag className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Halaman Awal', 'Start Page')}
              </span>
            </div>
            <select
              value={state.startPage}
              onChange={(e) => onChangeStartPage(e.target.value as ModulePage)}
              className="rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-bold outline-none shrink-0"
            >
              <option value="overview">{tx('Ringkasan', 'Overview')}</option>
              <option value="wallet">{tx('Dompet', 'Wallet')}</option>
              <option value="paylater">PayLater</option>
              <option value="spending">{tx('Pengeluaran', 'Spending')}</option>
              <option value="budget">{tx('Anggaran', 'Budget')}</option>
              <option value="bills">{tx('Tagihan', 'Bills')}</option>
              <option value="assets">{tx('Aset', 'Assets')}</option>
              <option value="goals">{tx('Kantung & Goals', 'Pockets & Goals')}</option>
            </select>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                {tx('Mata Uang Utama', 'Primary Currency')}
              </span>
            </div>
            <select
              value={state.mainCurrency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              className="rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-bold outline-none shrink-0"
            >
              <option value="IDR">IDR (Rupiah)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="SGD">SGD (Singapore Dollar)</option>
              <option value="JPY">JPY (Japanese Yen)</option>
            </select>
          </div>

          {/* Automated Monthly & Annual Achievement Recap Settings */}
          <div className="px-4 py-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-900 dark:text-white block">
                  {tx('Rekap Otomatis Pergantian Bulan & Tahun', 'Auto Month & Year Achievement Recap')}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tx(
                    'Munculkan notifikasi ringkasan pencapaian & infografis saat berganti bulan/tahun.',
                    'Show achievement summary & infographic notifications on month/year rollovers.'
                  )}
                </span>
              </div>
              {onToggleRecapAuto && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={recapAutoEnabled}
                  onClick={onToggleRecapAuto}
                  className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                    recapAutoEnabled
                      ? 'bg-emerald-600 justify-end'
                      : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-white shadow-xs" />
                </button>
              )}
            </div>

            {onOpenPeriodRecap && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenPeriodRecap('monthly', getPreviousMonthKey(getMonthKey(new Date())))}
                  className="px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-900 dark:text-white whitespace-nowrap"
                >
                  {tx('Preview Rekap Bulanan', 'Preview Monthly Recap')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPeriodRecap('yearly', String(new Date().getFullYear()))}
                  className="px-3 py-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap"
                >
                  {tx('Preview Rekap Tahunan', 'Preview Annual Recap')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-App Confirmation Dialog for Format / Reset from Zero */}
      {resetModalMode && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !formatting && setResetModalMode(null)}
        >
          <div
            className="w-full max-w-md rounded-[28px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-zinc-900 dark:text-white">
                    {resetModalMode === 'all'
                      ? tx('Format Semua Data Perangkat?', 'Format All Device Data?')
                      : tx('Kosongkan Akun Aktif ke 0?', 'Reset Active Account to 0?')}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tx('Tindakan ini tidak dapat dibatalkan.', 'This action cannot be undone.')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetModalMode(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed bg-zinc-50 dark:bg-zinc-800/60 rounded-2xl p-3.5">
              {resetModalMode === 'all'
                ? tx(
                    'Seluruh ruang akun, transaksi, kartu, PayLater, tagihan, kantung, aset, serta cache IndexedDB dan LocalStorage perangkat akan diformat menjadi 0.',
                    'All accounts, transactions, cards, PayLater records, bills, goals, assets, and device storage (IndexedDB + LocalStorage) will be formatted back to 0.'
                  )
                : tx(
                    `Semua transaksi, kartu, cicilan, utang/piutang, tagihan, anggaran, aset, dan kantung pada "${activeWorkspace?.name || 'akun aktif'}" akan dihapus menjadi 0.`,
                    `All transactions, cards, installments, debts, bills, budgets, assets, and goals in "${activeWorkspace?.name || 'active account'}" will be cleared to 0.`
                  )}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={formatting}
                onClick={() => setResetModalMode(null)}
                className="py-2.5 px-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200"
              >
                {tx('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={formatting}
                onClick={confirmFormatReset}
                className="py-2.5 px-4 rounded-2xl bg-rose-600 text-white text-xs font-extrabold"
              >
                {formatting
                  ? tx('Memformat...', 'Formatting...')
                  : tx('Ya, Format ke 0', 'Yes, Format to 0')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
