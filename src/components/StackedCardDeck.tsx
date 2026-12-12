import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, History, Pencil, Trash2 } from 'lucide-react';
import type { CardColorTheme } from '../types/finance';
import { useLanguage } from '../utils/i18n';
import { CARD_COLOR_PRESETS } from './BrandIcons';

export interface StackedDeckItem {
  id: string;
  colorTheme: CardColorTheme;
  topLeftIcon?: React.ReactNode;
  topLeftTitle: string;
  topLeftSubtitle?: string;
  topRightBadge?: string;
  mainValue: string;
  mainLabel?: string;
  bottomLeftText?: string;
  bottomRightText?: string;
  cardChip?: boolean;
  extraContent?: React.ReactNode;
}

interface StackedCardDeckProps {
  items: StackedDeckItem[];
  emptyText?: string;
  onPreview: (id: string) => void;
  onEdit?: (id: string) => void;
  onHistory?: (id: string) => void;
  onDelete?: (id: string) => void;
  primaryActionLabel?: (id: string) => string | null;
  onPrimaryAction?: (id: string) => void;
  layoutMode?: 'stack' | 'grid';
}

export function VisualCardSurface({
  item,
  isSelected = false,
  compact = false,
}: {
  item: StackedDeckItem;
  isSelected?: boolean;
  compact?: boolean;
}) {
  const theme = CARD_COLOR_PRESETS[item.colorTheme] || CARD_COLOR_PRESETS['bca-black'];

  return (
    <div
      className={`relative w-full aspect-[1.586/1] rounded-[24px] p-5 sm:p-6 overflow-hidden select-none transition-shadow duration-200 ${theme.bgClass} ${theme.textClass} ${
        isSelected
          ? 'shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)] ring-2 ring-white/40'
          : 'shadow-[0_14px_30px_-10px_rgba(0,0,0,0.30)]'
      }`}
      style={{ backgroundColor: theme.swatch }}
    >
      {/* Decorative gradient shimmer pattern overlay */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: theme.pattern }}
      />

      {/* Subtle metallic highlight rim */}
      <div className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/20" />

      {/* Decorative subtle spirograph arcs matching Apple Wallet cards */}
      <svg
        viewBox="0 0 200 120"
        className="pointer-events-none absolute -right-8 -bottom-8 w-52 h-36 opacity-15"
        fill="none"
      >
        <circle cx="130" cy="80" r="36" stroke="currentColor" strokeWidth="1" />
        <circle cx="130" cy="80" r="52" stroke="currentColor" strokeWidth="0.9" />
        <circle cx="130" cy="80" r="68" stroke="currentColor" strokeWidth="0.8" />
      </svg>

      <div className="relative h-full flex flex-col justify-between">
        {/* Top Row: Brand Logo + Title + Optional Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {item.topLeftIcon}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold tracking-tight truncate leading-tight">
                {item.topLeftTitle}
              </p>
              {item.topLeftSubtitle && (
                <p className="text-[11px] opacity-80 font-medium truncate mt-0.5">
                  {item.topLeftSubtitle}
                </p>
              )}
            </div>
          </div>

          {item.topRightBadge && (
            <span className="px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-sm text-[11px] font-bold whitespace-nowrap shrink-0">
              {item.topRightBadge}
            </span>
          )}
        </div>

        {/* Middle Row: EMV Chip + Main Balance / Value */}
        <div className="flex items-end justify-between gap-2 my-auto pt-2 min-w-0">
          <div className="min-w-0 flex-1">
            {item.mainLabel && (
              <p className="text-[11px] font-semibold opacity-75 truncate">{item.mainLabel}</p>
            )}
            <p
              className={`${
                compact ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'
              } font-extrabold tracking-tight tabular-nums leading-tight mt-0.5 truncate`}
            >
              {item.mainValue}
            </p>
            {item.extraContent}
          </div>

          {item.cardChip !== false && (
            <div className="flex items-center gap-2 opacity-80 shrink-0">
              {/* EMV Chip */}
              <div className="w-8 h-6 rounded-md border border-current/35 bg-white/15 grid grid-cols-2 gap-px p-0.5">
                <div className="border-r border-b border-current/25" />
                <div className="border-b border-current/25" />
                <div className="border-r border-current/25" />
                <div />
              </div>
              {/* Contactless signal */}
              <svg viewBox="0 0 24 24" className="w-4 h-4 opacity-80" fill="none">
                <path d="M8.5 15.5a5 5 0 0 1 0-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M12 18a8.5 8.5 0 0 1 0-12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M15.5 20.5a12 12 0 0 1 0-17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>

        {/* Bottom Row: Footer Meta */}
        {(item.bottomLeftText || item.bottomRightText) && (
          <div className="flex items-center justify-between gap-3 text-[11px] font-semibold opacity-85 pt-2 border-t border-white/15">
            <span className="truncate">{item.bottomLeftText}</span>
            <span className="whitespace-nowrap shrink-0 tabular-nums">{item.bottomRightText}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export const StackedCardDeck: React.FC<StackedCardDeckProps> = ({
  items,
  emptyText = 'Belum ada kartu yang ditambahkan.',
  onPreview,
  onEdit,
  onHistory,
  onDelete,
  primaryActionLabel,
  onPrimaryAction,
  layoutMode = 'stack',
}) => {
  const { tx } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <div className="kasku-card p-8 text-center text-sm text-zinc-500">
        {emptyText}
      </div>
    );
  }

  if (layoutMode === 'grid') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const actionLabel = primaryActionLabel?.(item.id);
          return (
            <motion.div
              key={item.id}
              layout
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
              className="space-y-2"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => onPreview(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onPreview(item.id);
                }}
                className="cursor-pointer focus:outline-none"
              >
                <VisualCardSurface item={item} compact />
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onPreview(item.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {tx('Pratinjau', 'Preview')}
                  </button>
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                  {onHistory && (
                    <button
                      type="button"
                      onClick={() => onHistory(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                    >
                      <History className="w-3.5 h-3.5" />
                      {tx('Riwayat', 'History')}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {actionLabel && onPrimaryAction && (
                    <button
                      type="button"
                      onClick={() => onPrimaryAction(item.id)}
                      className="px-3 py-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      {actionLabel}
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="Hapus kartu"
                      className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    );
  }

  const selectedIndex = items.findIndex((x) => x.id === selectedId);

  return (
    <div className="relative z-10 max-w-[430px] mx-auto w-full pb-4">
      <div className="relative flex flex-col">
        {items.map((item, idx) => {
          const isSelected = selectedId === item.id;
          const isAboveSelected = selectedIndex !== -1 && idx < selectedIndex;
          const isBelowSelected = selectedIndex !== -1 && idx > selectedIndex;
          const isImmediatelyAfterSelected = selectedIndex !== -1 && idx === selectedIndex + 1;
          const actionLabel = primaryActionLabel?.(item.id);

          // Stacked Apple Wallet geometry:
          // - Container stays at z-10 so sticky page header (z-30) is NEVER overlapped.
          // - When a card is touched:
          //   * Cards above shift subtly upward with generous overlap clearance so their headers stay visible
          //   * Touched card drops forward cleanly
          //   * Card right after leaves room for the action tray and remaining cards stack neatly underneath
          let marginTopClass = idx === 0 ? 'mt-0' : '-mt-[116px] sm:-mt-[126px]';
          if (isImmediatelyAfterSelected) {
            marginTopClass = 'mt-3';
          } else if (isSelected && idx > 0) {
            marginTopClass = '-mt-[64px] sm:-mt-[72px]';
          }

          return (
            <motion.div
              key={item.id}
              layout
              initial={false}
              animate={{
                y: isSelected ? 6 : isAboveSelected ? -4 : isBelowSelected ? 4 : 0,
                scale: isSelected ? 1.012 : isAboveSelected || isBelowSelected ? 0.985 : 1,
                opacity: selectedIndex !== -1 && !isSelected ? 0.94 : 1,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              style={{ zIndex: isSelected ? 20 : idx + 1 }}
              className={`relative ${marginTopClass}`}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isSelected) {
                    onPreview(item.id);
                  } else {
                    setSelectedId(item.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (isSelected) onPreview(item.id);
                    else setSelectedId(item.id);
                  }
                }}
                className="cursor-pointer focus:outline-none active:scale-[0.985] transition-transform"
              >
                <VisualCardSurface item={item} isSelected={isSelected} />
              </div>

              <AnimatePresence>
                {isSelected && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="mt-2.5 px-2 py-2 rounded-2xl bg-white/95 dark:bg-zinc-900/95 border border-zinc-200/80 dark:border-zinc-800 shadow-lg backdrop-blur-md flex items-center justify-between gap-2 flex-wrap"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onPreview(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {tx('Pratinjau', 'Preview')}
                      </button>
                      {onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      {onHistory && (
                        <button
                          type="button"
                          onClick={() => onHistory(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          <History className="w-3.5 h-3.5" />
                          {tx('Riwayat', 'History')}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {actionLabel && onPrimaryAction && (
                        <button
                          type="button"
                          onClick={() => onPrimaryAction(item.id)}
                          className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          {actionLabel}
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          aria-label={tx('Hapus', 'Delete')}
                          className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {items.length > 1 && (
        <p className="text-center text-[11px] font-medium text-zinc-500 mt-3 px-2">
          {selectedId
            ? tx(
                'Ketuk kartu terpilih lagi untuk Pratinjau penuh, atau pilih kartu lain.',
                'Tap the selected card again for full Preview, or pick another card.'
              )
            : tx(
                'Sentuh kartu mana saja untuk efek drop & melihat menu aksi.',
                'Tap any card to drop & open quick actions.'
              )}
        </p>
      )}
    </div>
  );
};
