import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Layers,
  Plus,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import type { ModulePage, WorkspaceAccount } from '../types/finance';
import { WORKSPACE_CATEGORY_META } from '../data/workspaceTemplates';
import { formatCompactID } from '../utils/format';
import { useLanguage } from '../utils/i18n';

interface WorkspaceFeaturePanelProps {
  workspace: WorkspaceAccount;
  hideAmounts: boolean;
  onNavigate: (page: ModulePage) => void;
  onLogFamilyContribution: (memberId: string, amount: number, note: string) => void;
  onQuickCreateClientInvoice: (clientName: string, title: string, amount: number, dueDateISO: string) => void;
}

export const WorkspaceFeaturePanel: React.FC<WorkspaceFeaturePanelProps> = ({
  workspace,
  hideAmounts,
  onNavigate,
  onLogFamilyContribution,
  onQuickCreateClientInvoice,
}) => {
  const { tx } = useLanguage();
  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState(workspace.members?.[0]?.id || '');
  const [contribAmount, setContribAmount] = useState('1500000');
  const [contribNote, setContribNote] = useState('Setoran kas bulanan');

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invClient, setInvClient] = useState('');
  const [invTitle, setInvTitle] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invDue, setInvDue] = useState('2026-12-28');

  const mask = (v: string) => (hideAmounts ? '••••••' : v);
  const { state } = workspace;

  const businessMetrics = useMemo(() => {
    const revenue = state.transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const opex = state.transactions
      .filter((t) => t.type === 'expense' && !t.excludeFromSpending)
      .reduce((s, t) => s + t.amount, 0);
    const profit = revenue - opex;
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
    const estimatedPphUmkm = Math.round(revenue * 0.005);
    const clientReceivables = (state.debtReceivables || [])
      .filter((d) => d.kind === 'receivable' && d.status !== 'settled')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const supplierPayables = (state.debtReceivables || [])
      .filter((d) => d.kind === 'debt' && d.status !== 'settled')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

    return { revenue, opex, profit, marginPct, estimatedPphUmkm, clientReceivables, supplierPayables };
  }, [state]);

  const personalMetrics = useMemo(() => {
    const emergencyGoal = state.goals.find((g) => g.name.toLowerCase().includes('darurat')) || state.goals[0];
    const emergencyPct = emergencyGoal && emergencyGoal.targetAmount > 0
      ? Math.min(100, Math.round((emergencyGoal.savedAmount / emergencyGoal.targetAmount) * 100))
      : 0;
    const paylaterCards = state.cards.filter((c) => c.type === 'paylater');
    const paylaterAvail = paylaterCards.reduce((s, c) => s + c.balance, 0);
    const pendingSplit = (state.splitBills || []).reduce(
      (s, sb) => s + sb.participants.filter((p) => !p.isPaid).reduce((ps, p) => ps + p.amount, 0),
      0
    );
    return { emergencyGoal, emergencyPct, paylaterAvail, pendingSplit };
  }, [state]);

  const familyMetrics = useMemo(() => {
    const members = workspace.members || [];
    const totalTarget = members.reduce((s, m) => s + m.monthlyTarget, 0);
    const totalContributed = members.reduce((s, m) => s + m.contributedThisMonth, 0);
    const unpaidHouseholdBills = state.bills.filter((b) => !b.isPaid).length;
    return { members, totalTarget, totalContributed, unpaidHouseholdBills };
  }, [workspace.members, state.bills]);

  const meta = WORKSPACE_CATEGORY_META[workspace.category];

  return (
    <section className="kasku-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
            {workspace.category === 'family' ? (
              <Users className="w-5 h-5" />
            ) : workspace.category === 'business' ? (
              <Building2 className="w-5 h-5" />
            ) : (
              <User className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
              {meta.label} · {workspace.name}
            </p>
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white truncate">
              {workspace.category === 'family'
                ? tx('Kontribusi Anggota & Kas Rumah Tangga', 'Member Contributions & Household Ledger')
                : workspace.category === 'business'
                ? `${workspace.businessName || workspace.name} · ${tx('Performa Usaha', 'Business Performance')}`
                : tx('Fokus Finansial Pribadi', 'Personal Financial Focus')}
            </h2>
          </div>
        </div>

        {workspace.category === 'family' && (
          <button
            type="button"
            onClick={() => {
              if (!selectedMemberId && familyMetrics.members[0]) {
                setSelectedMemberId(familyMetrics.members[0].id);
              }
              setShowFamilyForm((v) => !v);
            }}
            className="px-3.5 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat Kontribusi
          </button>
        )}

        {workspace.category === 'business' && (
          <button
            type="button"
            onClick={() => setShowInvoiceForm((v) => !v)}
            className="px-3.5 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Buat Catatan Invoice
          </button>
        )}

        {workspace.category === 'personal' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('paylater')}
              className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              PayLater
            </button>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Kantung
            </button>
          </div>
        )}
      </div>

      {/* PERSONAL FEATURE STRIP */}
      {workspace.category === 'personal' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              {personalMetrics.emergencyGoal?.name || 'Dana Darurat'}
            </p>
            <p className="text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {personalMetrics.emergencyPct}% tercapai
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              {personalMetrics.emergencyGoal ? mask(formatCompactID(personalMetrics.emergencyGoal.savedAmount)) : 'Belum dibuat'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Sisa Limit PayLater Aman
            </p>
            <p className="text-xl font-extrabold tabular-nums text-zinc-900 dark:text-white mt-0.5">
              {mask(formatCompactID(personalMetrics.paylaterAvail))}
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {state.cards.filter((c) => c.type === 'paylater').length} kartu PayLater aktif
            </p>
          </div>
          <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Tagihan Split Bill Tertunda
            </p>
            <p className="text-xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
              {mask(formatCompactID(personalMetrics.pendingSplit))}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('paylater')}
              className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mt-0.5 inline-flex items-center gap-1 hover:underline"
            >
              Kelola Split Bill <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* FAMILY FEATURE PANEL */}
      {workspace.category === 'family' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {familyMetrics.members.map((member) => {
              const pct = member.monthlyTarget > 0
                ? Math.min(100, Math.round((member.contributedThisMonth / member.monthlyTarget) * 100))
                : 100;
              return (
                <div
                  key={member.id}
                  className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{member.role}</p>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {mask(formatCompactID(member.contributedThisMonth))} / {mask(formatCompactID(member.monthlyTarget))}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 px-1 flex-wrap gap-2">
            <span className="tabular-nums">
              Total Iuran Bulan Ini: <strong className="text-zinc-900 dark:text-white">{mask(formatCompactID(familyMetrics.totalContributed))}</strong> dari target {mask(formatCompactID(familyMetrics.totalTarget))}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline"
            >
              {familyMetrics.unpaidHouseholdBills} Tagihan Rumah Tangga Belum Lunas <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {showFamilyForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(contribAmount) || 0;
                if (!selectedMemberId || amt <= 0) return;
                onLogFamilyContribution(selectedMemberId, amt, contribNote);
                setShowFamilyForm(false);
              }}
              className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Anggota Keluarga
                </label>
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-bold outline-none"
                >
                  {familyMetrics.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-bold tabular-nums outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Catatan
                </label>
                <input
                  type="text"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Simpan
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* BUSINESS FEATURE PANEL */}
      {workspace.category === 'business' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5 min-w-0">
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">{tx('Omzet Masuk', 'Revenue')}</p>
              <p className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
                {mask(formatCompactID(businessMetrics.revenue))}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{tx('Bulan Des 2026', 'Dec 2026')}</p>
            </div>
            <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5 min-w-0">
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">{tx('Biaya Operasional', 'OpEx')}</p>
              <p className="text-lg font-extrabold tabular-nums text-rose-600 dark:text-rose-400 mt-0.5 truncate">
                {mask(formatCompactID(businessMetrics.opex))}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{tx('HPP, Payroll & Sewa', 'COGS, Payroll & Rent')}</p>
            </div>
            <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5 min-w-0">
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">{tx('Laba Bersih', 'Net Profit')}</p>
              <p className="text-lg font-extrabold tabular-nums text-zinc-900 dark:text-white mt-0.5 truncate">
                {mask(formatCompactID(businessMetrics.profit))}
              </p>
              <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                Margin {businessMetrics.marginPct}%
              </p>
            </div>
            <div className="rounded-2xl bg-white/75 dark:bg-zinc-900/75 border border-zinc-200/70 dark:border-zinc-800 p-3.5 min-w-0">
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">{tx('Estimasi PPh UMKM 0,5%', 'Est. UMKM Tax 0.5%')}</p>
              <p className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                {mask(formatCompactID(businessMetrics.estimatedPphUmkm))}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                {workspace.businessTaxId ? `NPWP ${workspace.businessTaxId}` : 'PP 55/2022'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 px-1 flex-wrap gap-2">
            <span className="tabular-nums">
              Piutang Klien: <strong className="text-emerald-600 dark:text-emerald-400">{mask(formatCompactID(businessMetrics.clientReceivables))}</strong> · Utang Supplier: <strong className="text-rose-600 dark:text-rose-400">{mask(formatCompactID(businessMetrics.supplierPayables))}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('paylater')}
              className="font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline"
            >
              Kelola Piutang &amp; Utang Vendor <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {showInvoiceForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(invAmount) || 0;
                if (!invClient.trim() || !invTitle.trim() || amt <= 0) return;
                const prefix = workspace.invoicePrefix || 'INV-';
                onQuickCreateClientInvoice(
                  `${invClient.trim()} (${prefix}${Math.floor(100 + Math.random() * 899)})`,
                  invTitle.trim(),
                  amt,
                  invDue
                );
                setInvClient('');
                setInvTitle('');
                setInvAmount('');
                setShowInvoiceForm(false);
              }}
              className="rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/50 p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Nama Klien
                </label>
                <input
                  type="text"
                  value={invClient}
                  onChange={(e) => setInvClient(e.target.value)}
                  placeholder="PT Maju Terus"
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Pekerjaan / Proyek
                </label>
                <input
                  type="text"
                  value={invTitle}
                  onChange={(e) => setInvTitle(e.target.value)}
                  placeholder="Termin 1 Desain"
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Nilai (Rp)
                </label>
                <input
                  type="number"
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  placeholder="5000000"
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs tabular-nums outline-none"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Jatuh Tempo
                </label>
                <input
                  type="date"
                  value={invDue}
                  onChange={(e) => setInvDue(e.target.value)}
                  className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-2 text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 px-3 rounded-xl bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Simpan
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
};
