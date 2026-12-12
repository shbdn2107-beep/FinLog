import React from 'react';
import {
  Banknote,
  Building2,
  Car,
  CreditCard,
  Droplets,
  Film,
  Globe,
  HeartPulse,
  Music,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Umbrella,
  Users,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import type { CardColorTheme } from '../types/finance';

export interface CardColorPreset {
  id: CardColorTheme;
  label: string;
  swatch: string;
  bgClass: string;
  textClass: string;
  pattern: string;
  accentDot: string;
}

export const CARD_COLOR_PRESETS: Record<CardColorTheme, CardColorPreset> = {
  'bca-black': {
    id: 'bca-black',
    label: 'Hitam Karbon',
    swatch: '#18181b',
    bgClass: 'bg-gradient-to-br from-zinc-700 via-zinc-900 to-black',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 22% 35%, rgba(255,255,255,0.22), transparent 50%)',
    accentDot: '#a1a1aa',
  },
  'spay-orange': {
    id: 'spay-orange',
    label: 'Oranye PayLater',
    swatch: '#ea580c',
    bgClass: 'bg-gradient-to-br from-orange-500 via-orange-600 to-red-700',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.24), transparent 48%)',
    accentDot: '#fed7aa',
  },
  'gopay-teal': {
    id: 'gopay-teal',
    label: 'Toska Digital',
    swatch: '#0d9488',
    bgClass: 'bg-gradient-to-br from-teal-500 via-emerald-600 to-cyan-900',
    textClass: 'text-white',
    pattern: 'linear-gradient(135deg, rgba(255,255,255,0.20) 0%, transparent 55%)',
    accentDot: '#99f6e4',
  },
  'kredivo-cobalt': {
    id: 'kredivo-cobalt',
    label: 'Biru Kobalt',
    swatch: '#2563eb',
    bgClass: 'bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-900',
    textClass: 'text-white',
    pattern: 'repeating-radial-gradient(circle at 80% 78%, rgba(255,255,255,0.09) 0 8px, transparent 8px 18px)',
    accentDot: '#bfdbfe',
  },
  'dbs-fresh': {
    id: 'dbs-fresh',
    label: 'Kuning Surya',
    swatch: '#f59e0b',
    bgClass: 'bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500',
    textClass: 'text-zinc-950',
    pattern: 'linear-gradient(125deg, rgba(220,38,38,0.55) 0%, transparent 45%)',
    accentDot: '#78350f',
  },
  danamon: {
    id: 'danamon',
    label: 'Grafit Gelap',
    swatch: '#27272a',
    bgClass: 'bg-gradient-to-br from-zinc-900 via-neutral-800 to-zinc-950',
    textClass: 'text-white',
    pattern: 'repeating-radial-gradient(circle at 75% 70%, rgba(255,255,255,0.08) 0 8px, transparent 8px 16px)',
    accentDot: '#d4d4d8',
  },
  'ocbc-gold': {
    id: 'ocbc-gold',
    label: 'Emas Sampanye',
    swatch: '#cdb68c',
    bgClass: 'bg-gradient-to-br from-[#e2d1b3] via-[#cdb68c] to-[#9c8256]',
    textClass: 'text-zinc-950',
    pattern: 'linear-gradient(135deg, rgba(255,255,255,0.35) 0%, transparent 60%)',
    accentDot: '#713f12',
  },
  'bri-dark': {
    id: 'bri-dark',
    label: 'Abu Metalik',
    swatch: '#404040',
    bgClass: 'bg-gradient-to-br from-neutral-800 via-zinc-900 to-black',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 80% 25%, rgba(255,255,255,0.14), transparent 45%)',
    accentDot: '#a3a3a3',
  },
  'mandiri-bonvoy': {
    id: 'mandiri-bonvoy',
    label: 'Marun Elegan',
    swatch: '#521515',
    bgClass: 'bg-gradient-to-br from-[#521515] via-[#310a0a] to-[#1a0505]',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 78% 72%, rgba(251,146,60,0.22), transparent 50%)',
    accentDot: '#fdba74',
  },
  'mandiri-platinum': {
    id: 'mandiri-platinum',
    label: 'Biru Platinum',
    swatch: '#1d4ed8',
    bgClass: 'bg-gradient-to-br from-[#1b589c] via-[#173e75] to-[#0d2449]',
    textClass: 'text-white',
    pattern: 'linear-gradient(135deg, rgba(250,204,21,0.22) 0%, transparent 50%)',
    accentDot: '#fde047',
  },
  'krom-blue': {
    id: 'krom-blue',
    label: 'Biru Langit',
    swatch: '#0ea5e9',
    bgClass: 'bg-gradient-to-br from-sky-300 via-sky-500 to-blue-700',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.35), transparent 55%)',
    accentDot: '#e0f2fe',
  },
  'bca-prioritas': {
    id: 'bca-prioritas',
    label: 'Perak Klasik',
    swatch: '#6b7280',
    bgClass: 'bg-gradient-to-br from-zinc-300 via-zinc-400 to-zinc-600',
    textClass: 'text-zinc-950',
    pattern: 'linear-gradient(145deg, rgba(255,255,255,0.45) 0%, transparent 60%)',
    accentDot: '#27272a',
  },
  'cash-slate': {
    id: 'cash-slate',
    label: 'Batu Sabak',
    swatch: '#475569',
    bgClass: 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 80% 80%, rgba(255,255,255,0.12), transparent 50%)',
    accentDot: '#cbd5e1',
  },
  'crimson-velvet': {
    id: 'crimson-velvet',
    label: 'Merah Delima',
    swatch: '#be123c',
    bgClass: 'bg-gradient-to-br from-rose-600 via-red-700 to-rose-950',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 25% 75%, rgba(255,255,255,0.18), transparent 55%)',
    accentDot: '#fecdd3',
  },
  'emerald-luxe': {
    id: 'emerald-luxe',
    label: 'Zamrud Mewah',
    swatch: '#047857',
    bgClass: 'bg-gradient-to-br from-emerald-600 via-emerald-800 to-green-950',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 80% 25%, rgba(255,255,255,0.20), transparent 55%)',
    accentDot: '#a7f3d0',
  },
  'violet-dusk': {
    id: 'violet-dusk',
    label: 'Ungu Senja',
    swatch: '#6d28d9',
    bgClass: 'bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-950',
    textClass: 'text-white',
    pattern: 'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 52%)',
    accentDot: '#ddd6fe',
  },
  'rose-quartz': {
    id: 'rose-quartz',
    label: 'Mawar Koral',
    swatch: '#db2777',
    bgClass: 'bg-gradient-to-br from-pink-500 via-rose-600 to-purple-900',
    textClass: 'text-white',
    pattern: 'radial-gradient(circle at 75% 25%, rgba(255,255,255,0.24), transparent 52%)',
    accentDot: '#fbcfe8',
  },
};

export const SELECTABLE_CARD_COLORS: CardColorTheme[] = [
  'bca-black',
  'spay-orange',
  'gopay-teal',
  'kredivo-cobalt',
  'emerald-luxe',
  'violet-dusk',
  'crimson-velvet',
  'ocbc-gold',
  'mandiri-platinum',
  'mandiri-bonvoy',
  'krom-blue',
  'dbs-fresh',
  'rose-quartz',
  'cash-slate',
];

export function BankProviderLogo({
  name,
  bank,
  size = 'md',
}: {
  name?: string;
  bank?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const key = `${bank || ''} ${name || ''}`.toLowerCase();
  const boxSize =
    size === 'sm' ? 'w-7 h-7 text-[9px]' : size === 'lg' ? 'w-11 h-11 text-xs' : 'w-9 h-9 text-[10px]';

  if (key.includes('bca')) {
    return (
      <div className={`${boxSize} rounded-xl bg-blue-700 text-white font-black flex items-center justify-center shadow-xs tracking-tight shrink-0`}>
        BCA
      </div>
    );
  }
  if (key.includes('mandiri')) {
    return (
      <div className={`${boxSize} rounded-xl bg-gradient-to-br from-blue-900 to-amber-500 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        MDR
      </div>
    );
  }
  if (key.includes('bri')) {
    return (
      <div className={`${boxSize} rounded-xl bg-blue-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        BRI
      </div>
    );
  }
  if (key.includes('bni')) {
    return (
      <div className={`${boxSize} rounded-xl bg-orange-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        BNI
      </div>
    );
  }
  if (key.includes('dbs')) {
    return (
      <div className={`${boxSize} rounded-xl bg-red-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        DBS
      </div>
    );
  }
  if (key.includes('ocbc')) {
    return (
      <div className={`${boxSize} rounded-xl bg-rose-700 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        OCBC
      </div>
    );
  }
  if (key.includes('danamon')) {
    return (
      <div className={`${boxSize} rounded-xl bg-amber-500 text-zinc-950 font-black flex items-center justify-center shadow-xs shrink-0`}>
        BDN
      </div>
    );
  }
  if (key.includes('krom')) {
    return (
      <div className={`${boxSize} rounded-xl bg-sky-500 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        KRM
      </div>
    );
  }
  if (key.includes('cimb')) {
    return (
      <div className={`${boxSize} rounded-xl bg-red-700 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        CIMB
      </div>
    );
  }
  if (key.includes('spay') || key.includes('shopee')) {
    return (
      <div className={`${boxSize} rounded-xl bg-orange-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        SPay
      </div>
    );
  }
  if (key.includes('gopay')) {
    return (
      <div className={`${boxSize} rounded-xl bg-teal-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        GoPay
      </div>
    );
  }
  if (key.includes('kredivo')) {
    return (
      <div className={`${boxSize} rounded-xl bg-sky-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        KRD
      </div>
    );
  }
  if (key.includes('akulaku')) {
    return (
      <div className={`${boxSize} rounded-xl bg-rose-600 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        AKL
      </div>
    );
  }
  if (key.includes('jago')) {
    return (
      <div className={`${boxSize} rounded-xl bg-amber-400 text-zinc-950 font-black flex items-center justify-center shadow-xs shrink-0`}>
        JAGO
      </div>
    );
  }
  if (key.includes('seabank')) {
    return (
      <div className={`${boxSize} rounded-xl bg-orange-500 text-white font-black flex items-center justify-center shadow-xs shrink-0`}>
        SEA
      </div>
    );
  }
  if (key.includes('tunai') || key.includes('cash')) {
    return (
      <div className={`${boxSize} rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Banknote className="w-4 h-4" />
      </div>
    );
  }

  return (
    <div className={`${boxSize} rounded-xl bg-zinc-800 text-white flex items-center justify-center shadow-xs shrink-0`}>
      <CreditCard className="w-4 h-4" />
    </div>
  );
}

export function BillProviderIcon({
  name,
  provider,
  size = 'md',
}: {
  name?: string;
  provider?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const key = `${provider || ''} ${name || ''}`.toLowerCase();
  const boxSize =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';

  if (key.includes('pln') || key.includes('listrik')) {
    return (
      <div className={`${boxSize} rounded-xl bg-amber-400 text-sky-900 flex items-center justify-center shadow-xs shrink-0`}>
        <Zap className="w-4 h-4 fill-current" />
      </div>
    );
  }
  if (key.includes('pdam') || key.includes('air')) {
    return (
      <div className={`${boxSize} rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Droplets className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('bpjs') || key.includes('kesehatan')) {
    return (
      <div className={`${boxSize} rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <HeartPulse className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('spotify') || key.includes('musik')) {
    return (
      <div className={`${boxSize} rounded-xl bg-[#1DB954] text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Music className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('netflix') || key.includes('video') || key.includes('disney')) {
    return (
      <div className={`${boxSize} rounded-xl bg-[#E50914] text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Film className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('wifi') || key.includes('indihome') || key.includes('biznet') || key.includes('internet')) {
    return (
      <div className={`${boxSize} rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Wifi className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('asuransi')) {
    return (
      <div className={`${boxSize} rounded-xl bg-slate-800 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <ShieldCheck className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('arisan') || key.includes('sosial')) {
    return (
      <div className={`${boxSize} rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Users className="w-4 h-4" />
      </div>
    );
  }
  if (key.includes('telkomsel') || key.includes('pulsa') || key.includes('xl')) {
    return (
      <div className={`${boxSize} rounded-xl bg-red-600 text-white flex items-center justify-center shadow-xs shrink-0`}>
        <Smartphone className="w-4 h-4" />
      </div>
    );
  }

  return (
    <div className={`${boxSize} rounded-xl bg-white/20 text-white flex items-center justify-center shadow-xs shrink-0`}>
      <Sparkles className="w-4 h-4" />
    </div>
  );
}

export function AssetGroupIcon({
  group,
  currencyCode,
}: {
  group: 'currency' | 'property' | 'vehicle' | 'portfolio';
  currencyCode?: string;
}) {
  if (group === 'property') {
    return (
      <div className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
        <Building2 className="w-4 h-4" />
      </div>
    );
  }
  if (group === 'vehicle') {
    return (
      <div className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
        <Car className="w-4 h-4" />
      </div>
    );
  }
  if (group === 'portfolio') {
    return (
      <div className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
        <TrendingUp className="w-4 h-4" />
      </div>
    );
  }
  const symbolMap: Record<string, string> = {
    IDR: 'Rp',
    USD: '$',
    SGD: 'S$',
    JPY: '¥',
  };
  return (
    <div className="w-9 h-9 rounded-xl bg-white/15 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
      {currencyCode ? symbolMap[currencyCode] || currencyCode : <Globe className="w-4 h-4" />}
    </div>
  );
}

export function GoalBadgeIcon({ name, kind }: { name: string; kind?: 'pocket' | 'goal' }) {
  const lower = name.toLowerCase();
  if (lower.includes('pensiun')) return <Umbrella className="w-4 h-4" />;
  if (kind === 'pocket' || lower.includes('kantung')) return <Wallet className="w-4 h-4" />;
  return <Sparkles className="w-4 h-4" />;
}
