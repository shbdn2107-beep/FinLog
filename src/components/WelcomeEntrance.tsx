import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Plus,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  FamilyMemberItem,
  WorkspaceAccentColor,
  WorkspaceAccount,
  WorkspaceCategory,
} from '../types/finance';
import {
  createWorkspaceAccount,
  WORKSPACE_CATEGORY_META,
  type NewWorkspaceInput,
} from '../data/workspaceTemplates';
import { formatCompactID } from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { FinLogLogo } from './FinLogLogo';

const ACCENT_CLASSES: Record<
  WorkspaceAccentColor,
  { grad: string; dot: string; label: string; ring: string }
> = {
  sky: {
    grad: 'from-sky-500 to-blue-600',
    dot: 'bg-sky-500',
    label: 'Biru Langit',
    ring: 'ring-sky-500',
  },
  emerald: {
    grad: 'from-emerald-500 to-teal-600',
    dot: 'bg-emerald-500',
    label: 'Zamrud',
    ring: 'ring-emerald-500',
  },
  indigo: {
    grad: 'from-indigo-500 to-violet-600',
    dot: 'bg-indigo-500',
    label: 'Indigo',
    ring: 'ring-indigo-500',
  },
  violet: {
    grad: 'from-purple-500 to-fuchsia-600',
    dot: 'bg-purple-500',
    label: 'Violet',
    ring: 'ring-purple-500',
  },
  amber: {
    grad: 'from-amber-500 to-orange-600',
    dot: 'bg-amber-500',
    label: 'Amber',
    ring: 'ring-amber-500',
  },
  rose: {
    grad: 'from-rose-500 to-pink-600',
    dot: 'bg-rose-500',
    label: 'Mawar',
    ring: 'ring-rose-500',
  },
};

function CategoryIcon({ category, className = 'w-5 h-5' }: { category: WorkspaceCategory; className?: string }) {
  if (category === 'family') return <Users className={className} />;
  if (category === 'business') return <Building2 className={className} />;
  return <User className={className} />;
}

interface AddWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (workspace: WorkspaceAccount) => void;
}

export const AddWorkspaceModal: React.FC<AddWorkspaceModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [category, setCategory] = useState<WorkspaceCategory>('personal');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState<WorkspaceAccentColor>('sky');
  const [useStarterData, setUseStarterData] = useState(true);
  const [personalFocus, setPersonalFocus] = useState<'cashflow' | 'saving' | 'paylater'>('cashflow');
  const [members, setMembers] = useState<FamilyMemberItem[]>([
    { id: 'new_m_1', name: 'Ayah', role: 'Kepala Keluarga', monthlyTarget: 10_000_000, contributedThisMonth: 0 },
    { id: 'new_m_2', name: 'Ibu', role: 'Bendahara Keluarga', monthlyTarget: 7_500_000, contributedThisMonth: 0 },
  ]);
  const [memberDraftName, setMemberDraftName] = useState('');
  const [memberDraftRole, setMemberDraftRole] = useState('Anggota');
  const [memberDraftTarget, setMemberDraftTarget] = useState('2000000');

  const [businessName, setBusinessName] = useState('');
  const [businessTaxId, setBusinessTaxId] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-2026-');

  if (!open) return null;

  const handleCategoryChange = (nextCat: WorkspaceCategory) => {
    setCategory(nextCat);
    setAccentColor(WORKSPACE_CATEGORY_META[nextCat].defaultAccent);
  };

  const handleAddMember = () => {
    const clean = memberDraftName.trim();
    if (!clean) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        role: memberDraftRole.trim() || 'Anggota',
        monthlyTarget: Math.max(0, Number(memberDraftTarget) || 0),
        contributedThisMonth: 0,
      },
    ]);
    setMemberDraftName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: NewWorkspaceInput = {
      name: name.trim() || WORKSPACE_CATEGORY_META[category].label,
      category,
      accentColor,
      description,
      useStarterData,
      personalFocus,
      members,
      businessName,
      businessTaxId,
      invoicePrefix,
    };
    const created = createWorkspaceAccount(payload);
    onCreate(created);
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="ios26-glass w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[30px] p-5 sm:p-6 text-zinc-900 dark:text-zinc-100 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Tambah Akun Keuangan</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Pilih kategori akun sesuai kebutuhan pencatatan Anda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-full bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Category Picker */}
          <div className="grid grid-cols-3 gap-2.5">
            {(['personal', 'family', 'business'] as WorkspaceCategory[]).map((cat) => {
              const meta = WORKSPACE_CATEGORY_META[cat];
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`p-3 rounded-2xl border text-left transition-all flex flex-col gap-1.5 ${
                    selected
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white shadow-md'
                      : 'bg-white/70 dark:bg-zinc-900/70 border-zinc-200/80 dark:border-zinc-800 hover:bg-white dark:hover:bg-zinc-800/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <CategoryIcon category={cat} className="w-4 h-4" />
                    {selected && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <p className="text-xs font-extrabold">{meta.shortLabel}</p>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-white/60 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 p-3.5 space-y-1">
            <p className="text-xs font-bold text-zinc-900 dark:text-white">
              Fitur {WORKSPACE_CATEGORY_META[category].label}
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              {WORKSPACE_CATEGORY_META[category].features.join(' · ')}
            </p>
          </div>

          {/* Account Name & Color */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Nama Akun / Ruang Keuangan
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  category === 'personal'
                    ? 'Misal: Tabungan Gaji & Investasi'
                    : category === 'family'
                    ? 'Misal: Kas Rumah Tangga Utama'
                    : 'Misal: Kedai Kopi Nusantara'
                }
                className="w-full rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Warna Identitas Akun
              </label>
              <div className="flex items-center gap-2.5 flex-wrap">
                {(Object.keys(ACCENT_CLASSES) as WorkspaceAccentColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAccentColor(color)}
                    title={ACCENT_CLASSES[color].label}
                    className={`w-8 h-8 rounded-full ${ACCENT_CLASSES[color].dot} flex items-center justify-center text-white transition ${
                      accentColor === color ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900 scale-110' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {accentColor === color && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category-Specific Configuration */}
          {category === 'personal' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Fokus Pengelolaan Pribadi
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'cashflow', label: 'Arus Kas Harian' },
                    { id: 'saving', label: 'Tabungan & Aset' },
                    { id: 'paylater', label: 'Kontrol PayLater' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPersonalFocus(opt.id)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition whitespace-nowrap ${
                      personalFocus === opt.id
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white/70 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {category === 'family' && (
            <div className="space-y-2.5 rounded-2xl bg-white/60 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Daftar Anggota Keluarga & Target Iuran Bulanan
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-zinc-900 dark:text-white">{m.name}</span>
                      <span className="text-zinc-500 ml-1.5">· {m.role}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCompactID(m.monthlyTarget)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMembers((prev) => prev.filter((item) => item.id !== m.id))}
                        className="text-zinc-400 hover:text-rose-500"
                        aria-label={`Hapus ${m.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-12 gap-1.5 pt-1">
                <input
                  type="text"
                  value={memberDraftName}
                  onChange={(e) => setMemberDraftName(e.target.value)}
                  placeholder="Nama"
                  className="col-span-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs outline-none"
                />
                <input
                  type="text"
                  value={memberDraftRole}
                  onChange={(e) => setMemberDraftRole(e.target.value)}
                  placeholder="Peran"
                  className="col-span-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs outline-none"
                />
                <input
                  type="number"
                  value={memberDraftTarget}
                  onChange={(e) => setMemberDraftTarget(e.target.value)}
                  placeholder="Target Rp"
                  className="col-span-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddMember}
                  className="col-span-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {category === 'business' && (
            <div className="space-y-2.5 rounded-2xl bg-white/60 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Identitas Usaha & Pengaturan Pajak
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                    Nama Badan / Toko
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="PT / CV / Nama Usaha"
                    className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                    Awalan Nomor Invoice
                  </label>
                  <input
                    type="text"
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value)}
                    placeholder="INV-2026-"
                    className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  NPWP Usaha (Opsional untuk estimasi PPh Final 0,5%)
                </label>
                <input
                  type="text"
                  value={businessTaxId}
                  onChange={(e) => setBusinessTaxId(e.target.value)}
                  placeholder="00.000.000.0-000.000"
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs tabular-nums outline-none"
                />
              </div>
            </div>
          )}

          {/* Starter Template vs Empty */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 px-3.5 py-3">
            <div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Isi dengan Data Contoh Relevan
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Memuat kategori, rekening &amp; contoh transaksi siap pakai
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={useStarterData}
              onClick={() => setUseStarterData((v) => !v)}
              className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                useStarterData ? 'bg-sky-600 justify-end' : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg hover:opacity-95 transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Buat &amp; Masuk ke Akun
          </button>
        </form>
      </div>
    </div>
  );
};

interface WelcomeEntranceProps {
  workspaces: WorkspaceAccount[];
  activeWorkspaceId: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onOpenAddModal: () => void;
  onCloseToApp?: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const WelcomeEntrance: React.FC<WelcomeEntranceProps> = ({
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onOpenAddModal,
  onCloseToApp,
  darkMode,
  onToggleDarkMode,
}) => {
  const { lang, setLang, tx } = useLanguage();

  return (
    <div className="min-h-screen kasku-canvas-bg text-zinc-900 dark:text-zinc-100 flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-5xl w-full mx-auto space-y-6 sm:space-y-8 my-auto py-2 sm:py-4">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FinLogLogo size="lg" showSubtitle subtitle={tx('Pencatat Keuangan Cerdas', 'Smart Personal Ledger')} />
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-full ios26-glass text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`px-2.5 py-1 rounded-full transition ${
                  lang === 'id' ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-full transition ${
                  lang === 'en' ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="px-3.5 py-2 rounded-full ios26-glass text-xs font-bold text-zinc-700 dark:text-zinc-200 whitespace-nowrap shrink-0"
            >
              {darkMode ? tx('Mode Terang', 'Light') : tx('Mode Gelap', 'Dark')}
            </button>
            {onCloseToApp && (
              <button
                type="button"
                onClick={onCloseToApp}
                className="px-3.5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0"
              >
                {tx('Lanjut ke Dasbor', 'Dashboard')}
              </button>
            )}
          </div>
        </div>

        {/* Hero Welcome Banner */}
        <div className="kasku-card p-5 sm:p-8 relative overflow-hidden">
          <div className="max-w-2xl space-y-3 relative z-10">
            <p className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {tx('Selamat Datang di FinLog', 'Welcome to FinLog')}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight">
              {tx(
                'Satu ruang elegan untuk Pribadi, Keluarga, dan Bisnis Anda.',
                'One refined space for your Personal, Family, and Business finances.'
              )}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {tx(
                'Pilih akun yang ingin Anda buka hari ini atau buat akun kategori baru dengan fitur yang otomatis menyesuaikan kebutuhan finansial Anda.',
                'Choose a workspace to open today or create a new categorized account tailored to your financial workflow.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-4 sm:px-5 py-3 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-lg hover:opacity-95 transition whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {tx('Tambah Akun Baru', 'Add New Account')}
              </button>
              <button
                type="button"
                onClick={() => onSelectWorkspace(activeWorkspaceId || workspaces[0]?.id)}
                className="px-4 sm:px-5 py-3 rounded-2xl ios26-glass text-xs sm:text-sm font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-2 hover:opacity-95 transition whitespace-nowrap shrink-0"
              >
                {tx('Buka Akun Terakhir', 'Open Last Account')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Saved Workspaces Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1 gap-2">
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
              {tx('Pilih Akun Tersimpan', 'Saved Accounts')} ({workspaces.length})
            </h2>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
              {tx('Autosave Aktif', 'Autosave On')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workspaces.map((ws) => {
              const meta = WORKSPACE_CATEGORY_META[ws.category];
              const accent = ACCENT_CLASSES[ws.accentColor] || ACCENT_CLASSES.sky;
              const isSelected = ws.id === activeWorkspaceId;
              const liquidCash = ws.state.cards
                .filter((c) => c.type !== 'paylater')
                .reduce((s, c) => s + c.balance, 0);
              const totalAssets = ws.state.assets.reduce((s, a) => s + a.valueIdr, 0);

              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSelectWorkspace(ws.id)}
                  className={`kasku-card p-5 text-left transition-all hover:-translate-y-0.5 active:scale-[0.99] flex flex-col justify-between gap-4 ${
                    isSelected ? `ring-2 ${accent.ring}` : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${accent.grad} text-white flex items-center justify-center shadow-md`}
                      >
                        <CategoryIcon category={ws.category} className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                        {meta.label}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-extrabold text-zinc-900 dark:text-white truncate">
                        {ws.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                        {ws.description || meta.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-200/70 dark:border-zinc-800/80 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        {ws.category === 'business' ? 'Kas & Aset Usaha' : 'Saldo Likuid'}
                      </p>
                      <p className="text-lg font-extrabold tabular-nums text-zinc-900 dark:text-white">
                        {formatCompactID(ws.category === 'business' ? Math.max(liquidCash, totalAssets) : liquidCash)}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                      Masuk <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {(['personal', 'family', 'business'] as WorkspaceCategory[]).map((cat) => {
            const meta = WORKSPACE_CATEGORY_META[cat];
            return (
              <div
                key={cat}
                className="rounded-3xl ios26-glass p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-zinc-900 dark:text-white">
                  <CategoryIcon category={cat} className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wide">{meta.label}</h4>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {meta.features.join(' · ')}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
