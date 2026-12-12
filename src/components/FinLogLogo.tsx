import React from 'react';

interface FinLogLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitle?: string;
  className?: string;
}

export const FinLogLogo: React.FC<FinLogLogoProps> = ({
  size = 'md',
  showSubtitle = false,
  subtitle = 'Smart Financial Ledger',
  className = '',
}) => {
  const dims =
    size === 'xl'
      ? { box: 'w-16 h-16 rounded-[22px]', text: 'text-3xl', sub: 'text-xs' }
      : size === 'lg'
      ? { box: 'w-12 h-12 rounded-[18px]', text: 'text-2xl', sub: 'text-[11px]' }
      : size === 'sm'
      ? { box: 'w-8 h-8 rounded-xl', text: 'text-sm', sub: 'text-[10px]' }
      : { box: 'w-9 h-9 rounded-[14px]', text: 'text-base', sub: 'text-[11px]' };

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        className={`${dims.box} relative shrink-0 flex items-center justify-center shadow-lg shadow-sky-900/20 dark:shadow-black/50 overflow-hidden`}
        style={{
          background:
            'linear-gradient(135deg, #0f172a 0%, #1e3a8a 45%, #0284c7 82%, #10b981 100%)',
        }}
      >
        {/* Subtle liquid glass specular highlight */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 42%, transparent 68%)',
          }}
        />
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[68%] h-[68%] relative z-10"
          aria-hidden="true"
        >
          {/* Rounded ledger frame */}
          <rect
            x="6.5"
            y="6.5"
            width="27"
            height="27"
            rx="7"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.6"
          />
          {/* Stylized F-Ledger spine & bars */}
          <path
            d="M13 28V13.5C13 12.1193 14.1193 11 15.5 11H27"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 19.5H23.5"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Ascending growth pulse dot & bar */}
          <path
            d="M19.5 27.5L23.5 23.5L27.5 19"
            stroke="#6ee7b7"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="28" cy="18.5" r="2.2" fill="#6ee7b7" />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span
            className={`${dims.text} font-extrabold tracking-tight leading-none text-zinc-900 dark:text-white`}
          >
            Fin<span className="text-sky-600 dark:text-sky-400">Log</span>
          </span>
        </div>
        {showSubtitle && (
          <p className={`${dims.sub} font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 truncate`}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
