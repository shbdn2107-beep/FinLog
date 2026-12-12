import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { AssetItem, CardColorTheme } from '../types/finance';
import {
  CURRENCY_RATES_TO_IDR,
  formatCurrencyAmount,
  formatFullDateID,
  formatNumberID,
  formatShortDateID,
} from '../utils/format';
import { useLanguage } from '../utils/i18n';
import { generateAssetPng, type GeneratedPngResult } from '../utils/sharePng';
import { AssetGroupIcon } from './BrandIcons';
import { PngShareModal } from './PngShareModal';
import { StackedCardDeck, VisualCardSurface, type StackedDeckItem } from './StackedCardDeck';

interface AssetsViewProps {
  mode: 'assets' | 'portfolio';
  assets: AssetItem[];
  hideAmounts: boolean;
  onToggleHide: () => void;
  onSwitchMode: (mode: 'assets' | 'portfolio') => void;
  onAddAsset: () => void;
  onEditAsset: (asset: AssetItem) => void;
  onDeleteAsset: (assetId: string) => void;
}

const ASSET_TO_CARD_COLOR: Record<AssetItem['colorTheme'], CardColorTheme> = {
  obsidian: 'bca-black',
  emerald: 'emerald-luxe',
  terracotta: 'spay-orange',
  cobalt: 'kredivo-cobalt',
  indigo: 'violet-dusk',
  amber: 'dbs-fresh',
  sky: 'krom-blue',
  rose: 'rose-quartz',
};

export const AssetsView: React.FC<AssetsViewProps> = ({
  mode,
  assets,
  hideAmounts,
  onToggleHide,
  onSwitchMode,
  onAddAsset,
  onEditAsset,
  onDeleteAsset,
}) => {
  const { tx } = useLanguage();
  const [ratesOpen, setRatesOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [portFilter, setPortFilter] = useState<'all' | 'gain'>('all');

  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || null,
    [assets, selectedAssetId]
  );

  const stats = useMemo(() => {
    const currencyAssets = assets.filter((a) => a.group === 'currency');
    const propertyAssets = assets.filter((a) => a.group === 'property');
    const vehicleAssets = assets.filter((a) => a.group === 'vehicle');
    const portfolioAssets = assets.filter((a) => a.group === 'portfolio');

    const totalAssets = assets.reduce((s, a) => s + a.valueIdr, 0);
    const currencyTotal = currencyAssets.reduce((s, a) => s + a.valueIdr, 0);
    const propertyTotal = propertyAssets.reduce((s, a) => s + a.valueIdr, 0);
    const vehicleTotal = vehicleAssets.reduce((s, a) => s + a.valueIdr, 0);
    const portfolioTotal = portfolioAssets.reduce((s, a) => s + a.valueIdr, 0);

    const portfolioInvested = portfolioAssets.reduce(
      (s, a) => s + (a.investedIdr ?? a.valueIdr),
      0
    );
    const unrealizedGain = portfolioTotal - portfolioInvested;
    const realizedGain = portfolioAssets.reduce((s, a) => s + (a.realizedGainIdr ?? 0), 0);

    return {
      currencyAssets,
      propertyAssets,
      vehicleAssets,
      portfolioAssets,
      totalAssets,
      currencyTotal,
      propertyTotal,
      vehicleTotal,
      portfolioTotal,
      unrealizedGain,
      realizedGain,
    };
  }, [assets]);

  const mapAssetsToDeck = (list: AssetItem[], totalDenominator?: number): StackedDeckItem[] =>
    list.map((item) => {
      const denom = totalDenominator || stats.totalAssets || 1;
      const pct = Math.round((item.valueIdr / denom) * 100);
      return {
        id: item.id,
        colorTheme: ASSET_TO_CARD_COLOR[item.colorTheme] || 'bca-black',
        topLeftIcon: <AssetGroupIcon group={item.group} currencyCode={item.currencyCode} />,
        topLeftTitle: item.name,
        topLeftSubtitle: item.subtitle || `${item.holdingsCount ?? 1} kepemilikan`,
        topRightBadge: `${pct}% porsi`,
        mainLabel:
          item.group === 'currency' && item.currencyCode !== 'IDR'
            ? `Nilai setara IDR (${formatCurrencyAmount(item.nativeAmount, item.currencyCode)})`
            : 'Nilai Tercatat',
        mainValue: mask(`Rp ${formatNumberID(item.valueIdr)}`),
        bottomLeftText: item.acquiredDateISO
          ? `Perolehan ${formatShortDateID(item.acquiredDateISO)}`
          : item.group.toUpperCase(),
        bottomRightText:
          item.investedIdr !== undefined && item.valueIdr > item.investedIdr
            ? `+${mask(`Rp ${formatNumberID(item.valueIdr - item.investedIdr)}`)}`
            : item.currencyCode,
        cardChip: false,
      };
    });

  if (mode === 'portfolio') {
    const visiblePortfolio =
      portFilter === 'gain'
        ? stats.portfolioAssets.filter((p) => p.valueIdr > (p.investedIdr ?? p.valueIdr))
        : stats.portfolioAssets;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSwitchMode('assets')}
            className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {tx('Kembali ke Aset', 'Back to Assets')}
          </button>
          <button
            type="button"
            onClick={onAddAsset}
            className="px-3.5 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {tx('Tambah Aset', 'Add Asset')}
          </button>
        </div>

        {/* Portfolio Summary Card */}
        <div className="kasku-card p-5 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-zinc-500">Total portofolio</p>
              <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
                {mask(formatNumberID(stats.portfolioTotal))}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleHide}
              className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
            >
              {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>

          <div className="space-y-1 text-xs font-semibold">
            <p className="text-zinc-500">
              Keuntungan berjalan{' '}
              <span className="text-emerald-600 font-bold tabular-nums">
                +{mask(formatNumberID(stats.unrealizedGain))}
              </span>
            </p>
            <p className="text-zinc-500">
              Keuntungan terealisasi{' '}
              <span className="text-emerald-600 font-bold tabular-nums">
                +{mask(formatNumberID(stats.realizedGain))}
              </span>
            </p>
          </div>

          <div className="flex gap-1 h-2 pt-1">
            {stats.portfolioAssets.map((p, i) => {
              const pct = stats.portfolioTotal > 0 ? (p.valueIdr / stats.portfolioTotal) * 100 : 20;
              const colors = ['bg-indigo-600', 'bg-emerald-600', 'bg-violet-600', 'bg-sky-600', 'bg-amber-600', 'bg-rose-600'];
              return (
                <div
                  key={p.id}
                  className={`h-full rounded-full ${colors[i % colors.length]}`}
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              );
            })}
          </div>

          <div className="pt-1 flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Harga portofolio diperbarui otomatis</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setPortFilter('all')}
            className={`h-11 rounded-full text-xs font-bold border transition-colors ${
              portFilter === 'all'
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-transparent'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            Semua Akun ({stats.portfolioAssets.length})
          </button>
          <button
            type="button"
            onClick={() => setPortFilter('gain')}
            className={`h-11 rounded-full text-xs font-bold border transition-colors ${
              portFilter === 'gain'
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-transparent'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            Untung Positif
          </button>
        </div>

        <StackedCardDeck
          items={mapAssetsToDeck(visiblePortfolio, stats.portfolioTotal)}
          emptyText="Belum ada akun investasi."
          onPreview={(id) => setSelectedAssetId(id)}
          onEdit={(id) => {
            const a = assets.find((x) => x.id === id);
            if (a) onEditAsset(a);
          }}
          onHistory={(id) => setSelectedAssetId(id)}
          onDelete={onDeleteAsset}
        />

        {selectedAsset && (
          <AssetPreviewModal
            asset={selectedAsset}
            hideAmounts={hideAmounts}
            onClose={() => setSelectedAssetId(null)}
            onEdit={() => {
              const target = selectedAsset;
              setSelectedAssetId(null);
              onEditAsset(target);
            }}
            onDelete={() => {
              onDeleteAsset(selectedAsset.id);
              setSelectedAssetId(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSwitchMode('portfolio')}
          className="px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
        >
          {tx('Lihat Portofolio', 'View Portfolio')}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setRatesOpen(true)}
            className="px-3 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {tx('Kurs', 'Rates')}
          </button>
          <button
            type="button"
            onClick={onAddAsset}
            className="px-3.5 py-2 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {tx('Tambah', 'Add')}
          </button>
        </div>
      </div>

      {/* Total Assets Hero Bar */}
      <div className="kasku-card p-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500">Total aset</p>
          <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
            {mask(formatNumberID(stats.totalAssets))}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleHide}
          className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
        >
          {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>

      {/* Currencies Section */}
      {stats.currencyAssets.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-extrabold">Mata uang</span>
            <span className="text-sm font-bold text-zinc-500 tabular-nums">
              {mask(formatNumberID(stats.currencyTotal))}
            </span>
          </div>

          <StackedCardDeck
            items={mapAssetsToDeck(stats.currencyAssets, stats.currencyTotal)}
            onPreview={(id) => setSelectedAssetId(id)}
            onEdit={(id) => {
              const a = assets.find((x) => x.id === id);
              if (a) onEditAsset(a);
            }}
            onHistory={(id) => setSelectedAssetId(id)}
            onDelete={onDeleteAsset}
          />
        </div>
      )}

      {/* Property & Vehicles Section */}
      {(stats.propertyAssets.length > 0 || stats.vehicleAssets.length > 0) && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-extrabold">Properti & Kendaraan</span>
            <span className="text-sm font-bold text-zinc-500 tabular-nums">
              {mask(formatNumberID(stats.propertyTotal + stats.vehicleTotal))}
            </span>
          </div>

          <StackedCardDeck
            items={mapAssetsToDeck([...stats.propertyAssets, ...stats.vehicleAssets])}
            onPreview={(id) => setSelectedAssetId(id)}
            onEdit={(id) => {
              const a = assets.find((x) => x.id === id);
              if (a) onEditAsset(a);
            }}
            onHistory={(id) => setSelectedAssetId(id)}
            onDelete={onDeleteAsset}
          />
        </div>
      )}

      {/* Portfolio Preview Section */}
      {stats.portfolioAssets.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-extrabold">Portofolio Investasi</span>
            <button
              type="button"
              onClick={() => onSwitchMode('portfolio')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400"
            >
              Kelola Portofolio ({stats.portfolioAssets.length}) →
            </button>
          </div>
          <StackedCardDeck
            items={mapAssetsToDeck(stats.portfolioAssets.slice(0, 4), stats.portfolioTotal)}
            onPreview={(id) => setSelectedAssetId(id)}
            onEdit={(id) => {
              const a = assets.find((x) => x.id === id);
              if (a) onEditAsset(a);
            }}
            onHistory={(id) => setSelectedAssetId(id)}
            onDelete={onDeleteAsset}
          />
        </div>
      )}

      {/* Exchange Rates Modal */}
      {ratesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setRatesOpen(false)}
        >
          <div className="kasku-card w-full max-w-sm p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Kurs Konversi ke IDR</h3>
              <button
                type="button"
                onClick={() => setRatesOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              {Object.entries(CURRENCY_RATES_TO_IDR).map(([code, rate]) => (
                <div
                  key={code}
                  className="flex justify-between py-2 border-b border-zinc-100 dark:border-zinc-800 last:border-0"
                >
                  <span className="font-semibold">1 {code}</span>
                  <span className="font-bold tabular-nums">Rp {formatNumberID(rate)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedAsset && (
        <AssetPreviewModal
          asset={selectedAsset}
          hideAmounts={hideAmounts}
          onClose={() => setSelectedAssetId(null)}
          onEdit={() => {
            const target = selectedAsset;
            setSelectedAssetId(null);
            onEditAsset(target);
          }}
          onDelete={() => {
            onDeleteAsset(selectedAsset.id);
            setSelectedAssetId(null);
          }}
        />
      )}
    </div>
  );
};

function AssetPreviewModal({
  asset,
  hideAmounts,
  onClose,
  onEdit,
  onDelete,
}: {
  asset: AssetItem;
  hideAmounts: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { lang, tx } = useLanguage();
  const [pngPreview, setPngPreview] = useState<GeneratedPngResult | null>(null);
  const mask = (s: string) => (hideAmounts ? '••••••' : s);

  const handleShareAsset = async () => {
    const res = await generateAssetPng(asset, lang);
    setPngPreview(res);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#f4f4f6] dark:bg-zinc-900 p-6 space-y-5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold truncate">{tx('Pratinjau Aset', 'Asset Preview')}</h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleShareAsset()}
                aria-label={tx('Bagikan PNG', 'Share PNG')}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onEdit}
                aria-label={tx('Edit aset', 'Edit asset')}
                className="w-10 h-10 rounded-full bg-white dark:bg-zinc-800 flex items-center justify-center"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>

          <VisualCardSurface
            item={{
              id: asset.id,
              colorTheme: ASSET_TO_CARD_COLOR[asset.colorTheme] || 'bca-black',
              topLeftIcon: <AssetGroupIcon group={asset.group} currencyCode={asset.currencyCode} />,
              topLeftTitle: asset.name,
              topLeftSubtitle: asset.subtitle || asset.group,
              mainLabel: tx('Nilai Tercatat (IDR)', 'Recorded Value (IDR)'),
              mainValue: mask(`Rp ${formatNumberID(asset.valueIdr)}`),
              bottomLeftText:
                asset.currencyCode !== 'IDR'
                  ? formatCurrencyAmount(asset.nativeAmount, asset.currencyCode)
                  : asset.acquiredDateISO
                  ? `${tx('Tanggal', 'Date')}: ${formatFullDateID(asset.acquiredDateISO)}`
                  : tx('Aset Aktif', 'Active Asset'),
              bottomRightText: asset.currencyCode,
              cardChip: false,
            }}
            isSelected
          />

          <div className="rounded-3xl bg-white dark:bg-zinc-800 p-4 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-500 shrink-0">{tx('Nilai Asli', 'Native Value')}</span>
              <span className="font-bold tabular-nums text-right truncate">
                {formatCurrencyAmount(asset.nativeAmount, asset.currencyCode)}
              </span>
            </div>
            {asset.investedIdr !== undefined && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 shrink-0">{tx('Modal Awal', 'Invested Capital')}</span>
                <span className="font-bold tabular-nums text-right truncate">Rp {formatNumberID(asset.investedIdr)}</span>
              </div>
            )}
            {asset.acquiredDateISO && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 shrink-0">{tx('Tanggal Perolehan', 'Acquired Date')}</span>
                <span className="font-semibold text-right truncate">{formatFullDateID(asset.acquiredDateISO)}</span>
              </div>
            )}
            {asset.notes && <p className="text-xs text-zinc-500 pt-1 break-words">{asset.notes}</p>}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-extrabold flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              {tx('Riwayat Perubahan Aset', 'Asset Valuation History')}
            </p>
            {asset.history && asset.history.length > 0 ? (
              <div className="space-y-1.5">
                {asset.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-white dark:bg-zinc-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{h.title}</p>
                      <p className="text-zinc-500">{formatShortDateID(h.dateISO)}</p>
                    </div>
                    <span className="font-extrabold tabular-nums text-emerald-600 shrink-0">
                      Rp {formatNumberID(h.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white dark:bg-zinc-800 text-xs text-zinc-500 text-center">
                {tx('Aset ini tercatat sebagai saldo aktif saat ini.', 'Recorded as an active balance.')}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShareAsset()}
              className="flex-1 min-w-[125px] h-11 px-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              {tx('Bagikan PNG', 'Share PNG')}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="flex-1 min-w-[100px] h-11 px-3 rounded-full bg-white dark:bg-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              {tx('Edit Aset', 'Edit Asset')}
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="px-4 h-11 rounded-full bg-white dark:bg-zinc-800 text-rose-600 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tx('Hapus', 'Delete')}
            </button>
          </div>
        </div>
      </div>

      <PngShareModal pngResult={pngPreview} onClose={() => setPngPreview(null)} />
    </>
  );
}
