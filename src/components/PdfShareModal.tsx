import React, { useState } from 'react';
import { Check, Download, FileText, Share2, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n';
import { sharePdfFile, triggerPdfDownload, type GeneratedPdfResult } from '../utils/recapPdf';

interface PdfShareModalProps {
  pdfResult: GeneratedPdfResult | null;
  onClose: () => void;
}

export const PdfShareModal: React.FC<PdfShareModalProps> = ({ pdfResult, onClose }) => {
  const { tx } = useLanguage();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!pdfResult) return null;

  const handleShare = async () => {
    try {
      setBusy(true);
      const res = await sharePdfFile(
        pdfResult.blob,
        pdfResult.filename,
        pdfResult.title,
        pdfResult.title
      );
      setStatusMsg(
        res === 'shared'
          ? tx('Laporan PDF berhasil dibagikan!', 'PDF report shared!')
          : tx('Perangkat tidak mendukung share langsung — file PDF diunduh.', 'Direct share unavailable — PDF downloaded.')
      );
    } catch {
      // user cancelled share sheet
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    triggerPdfDownload(pdfResult.blob, pdfResult.filename);
    setStatusMsg(tx(`Tersimpan: ${pdfResult.filename}`, `Saved: ${pdfResult.filename}`));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-white truncate">
                {pdfResult.title}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {pdfResult.filename} · {pdfResult.pageCount}{' '}
                {tx('halaman A4 lengkap', 'complete A4 pages')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Tutup pratinjau PDF', 'Close PDF preview')}
            className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Multi-page A4 scrollable preview (renders all pages cleanly on iOS & desktop) */}
        <div className="flex-1 overflow-y-auto bg-zinc-100 dark:bg-zinc-950 p-3 sm:p-5 space-y-4">
          {pdfResult.previewPages.map((pageSrc, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  {tx(`Halaman ${idx + 1} dari ${pdfResult.pageCount}`, `Page ${idx + 1} of ${pdfResult.pageCount}`)}
                </span>
                <span className="text-[10px] font-semibold text-zinc-400">A4 Portrait</span>
              </div>
              <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white shadow-sm">
                <img
                  src={pageSrc}
                  alt={`${pdfResult.title} - ${idx + 1}`}
                  className="w-full h-auto block"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5 shrink-0">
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
              {tx('Unduh PDF', 'Download PDF')}
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={busy}
              className="py-3 px-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              {tx('Bagikan PDF', 'Share PDF')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
