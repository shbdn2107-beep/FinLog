import React, { useState } from 'react';
import { Check, Download, Share2, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n';
import { sharePngFile, triggerPngDownload, type GeneratedPngResult } from '../utils/sharePng';

interface PngShareModalProps {
  pngResult: GeneratedPngResult | null;
  onClose: () => void;
}

export const PngShareModal: React.FC<PngShareModalProps> = ({ pngResult, onClose }) => {
  const { tx } = useLanguage();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!pngResult) return null;

  const handleShare = async () => {
    try {
      setBusy(true);
      const res = await sharePngFile(
        pngResult.blob,
        pngResult.filename,
        pngResult.title,
        pngResult.title
      );
      setStatusMsg(
        res === 'shared'
          ? tx('Gambar PNG dibagikan!', 'PNG shared!')
          : tx('Perangkat tidak mendukung share langsung — file PNG diunduh.', 'Direct share unavailable — PNG downloaded.')
      );
    } catch {
      // user cancelled share sheet
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    triggerPngDownload(pngResult.blob, pngResult.filename);
    setStatusMsg(tx(`Tersimpan: ${pngResult.filename}`, `Saved: ${pngResult.filename}`));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-[28px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 sm:p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white truncate">
              {pngResult.title}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {pngResult.filename}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Tutup pratinjau PNG', 'Close PNG preview')}
            className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 p-2 flex items-center justify-center">
          <img
            src={pngResult.dataUrl}
            alt={pngResult.title}
            className="w-full h-auto max-h-[56vh] object-contain rounded-xl shadow-xs"
          />
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-bold flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span className="truncate">{statusMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="py-3 px-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            {tx('Unduh PNG', 'Download PNG')}
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={busy}
            className="py-3 px-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            {tx('Bagikan PNG', 'Share PNG')}
          </button>
        </div>
      </div>
    </div>
  );
};
