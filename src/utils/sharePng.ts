import type {
  AssetItem,
  BillItem,
  CardAccount,
  DebtReceivableItem,
  GoalItem,
  HistoryLogEntry,
  InstallmentPlan,
  SplitBillItem,
  TransactionItem,
} from '../types/finance';
import type { LanguageCode } from './i18n';
import { formatCompactID, formatFullDateID, formatNumberID } from './format';
import type { PeriodAchievementRecap } from './periodRecap';
import { CARD_COLOR_PRESETS } from '../components/BrandIcons';

export interface GeneratedPngResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
  title: string;
}

function createHiResCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);
  return { canvas, ctx };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawEllipsisText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align;
  let out = text;
  if (ctx.measureText(out).width > maxWidth) {
    while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    out = `${out}...`;
  }
  ctx.fillText(out, x, y);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawFinLogBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  lightMode = false
) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  if (lightMode) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#0284c7');
  } else {
    grad.addColorStop(0, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0.12)');
  }
  roundRectPath(ctx, x, y, size, size, size * 0.28);
  ctx.fillStyle = grad;
  ctx.fill();

  // Ledger bars inside emblem
  ctx.fillStyle = '#ffffff';
  const pad = size * 0.25;
  const barW = size - pad * 2;
  roundRectPath(ctx, x + pad, y + size * 0.26, barW, size * 0.11, 2);
  ctx.fill();
  roundRectPath(ctx, x + pad, y + size * 0.45, barW * 0.72, size * 0.11, 2);
  ctx.fill();
  roundRectPath(ctx, x + pad, y + size * 0.64, barW * 0.48, size * 0.11, 2);
  ctx.fill();
  ctx.restore();
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color = '#cbd5e1'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawKeyValueRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  xLeft: number,
  xRight: number,
  y: number,
  labelColor = '#64748b',
  valueColor = '#0f172a',
  boldValue = true
) {
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = labelColor;
  ctx.textAlign = 'left';
  ctx.fillText(label, xLeft, y);

  ctx.font = `${boldValue ? '700' : '600'} 13px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = valueColor;
  drawEllipsisText(ctx, value, xRight, y, (xRight - xLeft) * 0.62, 'right');
}

function sanitizeFilename(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'dokumen';
}

async function finalizeCanvas(
  canvas: HTMLCanvasElement,
  filename: string,
  title: string
): Promise<GeneratedPngResult> {
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
  return { blob, dataUrl, filename, title };
}

function resolveThemeColors(themeId?: string): { c1: string; c2: string; accent: string } {
  const preset = themeId
    ? CARD_COLOR_PRESETS[themeId as keyof typeof CARD_COLOR_PRESETS]
    : undefined;
  const swatch = preset?.swatch || '#0f172a';
  switch (themeId) {
    case 'spay-orange':
      return { c1: '#ea580c', c2: '#be123c', accent: '#fed7aa' };
    case 'gopay-teal':
      return { c1: '#059669', c2: '#0f766e', accent: '#a7f3d0' };
    case 'kredivo-cobalt':
      return { c1: '#1d4ed8', c2: '#3730a3', accent: '#bfdbfe' };
    case 'emerald':
    case 'emerald-luxe':
      return { c1: '#047857', c2: '#0f766e', accent: '#a7f3d0' };
    case 'indigo':
    case 'violet':
    case 'violet-dusk':
      return { c1: '#6d28d9', c2: '#701a75', accent: '#ddd6fe' };
    case 'crimson':
    case 'crimson-velvet':
    case 'rose':
    case 'rose-quartz':
      return { c1: '#be123c', c2: '#4c0519', accent: '#fecdd3' };
    case 'sky':
    case 'krom-blue':
      return { c1: '#0284c7', c2: '#1e3a8a', accent: '#bae6fd' };
    case 'amber':
    case 'dbs-fresh':
      return { c1: '#d97706', c2: '#9a3412', accent: '#fde68a' };
    case 'mandiri-platinum':
      return { c1: '#1e3a8a', c2: '#0f172a', accent: '#fde68a' };
    default:
      return { c1: swatch, c2: '#0f172a', accent: preset?.accentDot || '#bae6fd' };
  }
}

/**
 * 1. TRANSACTION RECEIPT PNG ("Struk Keluar / Masuk / Transfer")
 */
export async function generateTransactionReceiptPng(
  tx: TransactionItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const W = 540;
  const rowsCount = 6 + (tx.cashback ? 1 : 0) + (tx.pointsEarned ? 1 : 0) + (tx.reimbursed ? 1 : 0) + (tx.notes ? 1 : 0);
  const H = 430 + rowsCount * 34;

  const { canvas, ctx } = createHiResCanvas(W, H);

  // Outer canvas backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#e2e8f0');
  bg.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const rx = 28;
  const ry = 28;
  const rw = W - 56;
  const rh = H - 56;

  // Soft shadow behind receipt paper
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, rx, ry, rw, rh, 20);
  ctx.fillStyle = '#fafaf9';
  ctx.fill();
  ctx.restore();

  // Subtle top serrated receipt notches
  ctx.save();
  ctx.fillStyle = '#d5dde7';
  const teeth = 16;
  const step = rw / teeth;
  for (let i = 0; i < teeth; i++) {
    ctx.beginPath();
    ctx.arc(rx + step * i + step / 2, ry, 5, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx + step * i + step / 2, ry + rh, 5, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const xLeft = rx + 28;
  const xRight = rx + rw - 28;
  let curY = ry + 42;

  // Brand Header
  drawFinLogBadge(ctx, xLeft, curY - 12, 38, true);
  ctx.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText('FinLog', xLeft + 48, curY + 7);
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(t('STRUK TRANSAKSI DIGITAL', 'DIGITAL TRANSACTION RECEIPT'), xLeft + 48, curY + 23);

  // Type badge on top-right
  const typeLabel =
    tx.type === 'income'
      ? t('PEMASUKAN', 'INCOME')
      : tx.type === 'transfer'
      ? 'TRANSFER'
      : t('PENGELUARAN', 'EXPENSE');
  const badgeColor =
    tx.type === 'income' ? '#059669' : tx.type === 'transfer' ? '#0284c7' : '#e11d48';
  const badgeBg =
    tx.type === 'income' ? '#ecfdf5' : tx.type === 'transfer' ? '#f0f9ff' : '#fff1f2';

  roundRectPath(ctx, xRight - 114, curY - 6, 114, 28, 14);
  ctx.fillStyle = badgeBg;
  ctx.fill();
  ctx.font = '800 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = badgeColor;
  ctx.textAlign = 'center';
  ctx.fillText(typeLabel, xRight - 57, curY + 12);

  curY += 48;
  drawDashedLine(ctx, xLeft, xRight, curY);

  // Merchant / Title & Big Amount
  curY += 32;
  ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  drawEllipsisText(ctx, tx.title, W / 2, curY, rw - 56, 'center');

  curY += 44;
  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = tx.type === 'income' ? '#059669' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(`${sign}Rp ${formatNumberID(tx.amount)}`, W / 2, curY);

  curY += 24;
  ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    `${formatFullDateID(tx.dateISO)}${tx.timeLabel ? ` · ${tx.timeLabel}` : ''}`,
    W / 2,
    curY
  );

  curY += 26;
  drawDashedLine(ctx, xLeft, xRight, curY);

  // Key-value receipt details
  curY += 32;
  drawKeyValueRow(ctx, t('Kategori', 'Category'), tx.category, xLeft, xRight, curY);
  curY += 34;

  if (tx.subcategory) {
    drawKeyValueRow(ctx, t('Subkategori', 'Subcategory'), tx.subcategory, xLeft, xRight, curY);
    curY += 34;
  }

  drawKeyValueRow(
    ctx,
    t('Sumber / Kartu', 'Payment Card'),
    tx.cardName || t('Tunai', 'Cash'),
    xLeft,
    xRight,
    curY
  );
  curY += 34;

  drawKeyValueRow(
    ctx,
    t('Status Tagihan', 'Billing Status'),
    tx.status === 'billed' ? t('Tertagih / Selesai', 'Billed / Settled') : t('Belum Tertagih', 'Unbilled'),
    xLeft,
    xRight,
    curY,
    '#64748b',
    tx.status === 'billed' ? '#059669' : '#d97706'
  );
  curY += 34;

  drawKeyValueRow(ctx, t('Metode Catat', 'Entry Source'), tx.source, xLeft, xRight, curY);
  curY += 34;

  if (tx.cashback) {
    drawKeyValueRow(
      ctx,
      'Cashback',
      `+Rp ${formatNumberID(tx.cashback)}`,
      xLeft,
      xRight,
      curY,
      '#64748b',
      '#059669'
    );
    curY += 34;
  }

  if (tx.pointsEarned) {
    drawKeyValueRow(
      ctx,
      t('Poin Reward', 'Reward Points'),
      `+${formatNumberID(tx.pointsEarned)} pts`,
      xLeft,
      xRight,
      curY,
      '#64748b',
      '#0284c7'
    );
    curY += 34;
  }

  if (tx.reimbursed) {
    drawKeyValueRow(
      ctx,
      'Reimburse',
      t('Diganti Kantor / Pihak Lain', 'Reimbursed'),
      xLeft,
      xRight,
      curY,
      '#64748b',
      '#059669'
    );
    curY += 34;
  }

  if (tx.notes) {
    drawKeyValueRow(ctx, t('Catatan', 'Notes'), tx.notes, xLeft, xRight, curY, '#64748b', '#334155', false);
    curY += 34;
  }

  // Footer
  curY += 6;
  drawDashedLine(ctx, xLeft, xRight, curY);
  curY += 28;
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`REF #${tx.id.toUpperCase()}`, W / 2, curY);
  curY += 18;
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    t('Dicetak otomatis oleh FinLog · Catatan Keuangan Perangkat', 'Generated by FinLog · Smart Personal Ledger'),
    W / 2,
    curY
  );

  return finalizeCanvas(
    canvas,
    `finlog-struk-${sanitizeFilename(tx.title)}.png`,
    t('Struk Transaksi FinLog', 'FinLog Transaction Receipt')
  );
}

/**
 * Helper to draw colored Card Preview Header & Summary Boxes
 */
function drawCardModalHeader(
  ctx: CanvasRenderingContext2D,
  W: number,
  colorTheme: string | undefined,
  eyebrow: string,
  title: string,
  subtitle: string,
  badgeRight: string
) {
  const colors = resolveThemeColors(colorTheme);
  const grad = ctx.createLinearGradient(0, 0, W, 178);
  grad.addColorStop(0, colors.c1);
  grad.addColorStop(1, colors.c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 178);

  // Subtle geometric circles
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(W - 45, 36, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 110, 155, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawFinLogBadge(ctx, 28, 24, 32, false);

  ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText(eyebrow.toUpperCase(), 70, 44);

  // Badge pill top right
  const pillW = Math.max(96, Math.min(180, ctx.measureText(badgeRight).width + 28));
  roundRectPath(ctx, W - 28 - pillW, 26, pillW, 28, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fill();
  ctx.font = '800 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(badgeRight, W - 28 - pillW / 2, 44);

  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  drawEllipsisText(ctx, title, 28, 108, W - 56, 'left');

  ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  drawEllipsisText(ctx, subtitle, 28, 134, W - 56, 'left');
}

function drawHistorySection(
  ctx: CanvasRenderingContext2D,
  history: HistoryLogEntry[],
  xLeft: number,
  xRight: number,
  startY: number,
  heading: string,
  emptyLabel: string
): number {
  let y = startY;
  ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(heading.toUpperCase(), xLeft, y);
  y += 14;

  const list = history.slice(0, 4);
  if (list.length === 0) {
    roundRectPath(ctx, xLeft, y, xRight - xLeft, 44, 14);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(emptyLabel, (xLeft + xRight) / 2, y + 27);
    return y + 54;
  }

  for (const h of list) {
    roundRectPath(ctx, xLeft, y, xRight - xLeft, 44, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0f172a';
    drawEllipsisText(ctx, h.title, xLeft + 12, y + 19, (xRight - xLeft) * 0.62, 'left');

    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(formatFullDateID(h.dateISO), xLeft + 12, y + 35);

    ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = h.kind === 'in' ? '#059669' : h.kind === 'out' ? '#e11d48' : '#334155';
    const prefix = h.kind === 'in' ? '+' : h.kind === 'out' ? '-' : '';
    drawEllipsisText(ctx, `${prefix}Rp ${formatNumberID(h.amount)}`, xRight - 12, y + 27, 150, 'right');

    y += 50;
  }
  return y;
}

/**
 * 2. DEBT & RECEIVABLE PNG ("Utang / Piutang Preview Card")
 */
export async function generateDebtReceivablePng(
  item: DebtReceivableItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const remaining = Math.max(0, item.totalAmount - item.paidAmount);
  const pct = item.totalAmount > 0 ? Math.min(100, Math.round((item.paidAmount / item.totalAmount) * 100)) : 0;
  const paymentEvents = (item.history || []).filter((h) => h.kind === 'in' || h.kind === 'out');
  const installmentCount = paymentEvents.length;
  const recentRows = Math.max(1, Math.min(4, (item.history || []).length));

  const W = 560;
  const H = 560 + recentRows * 50 + (item.notes ? 44 : 0);
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const kindLabel = item.kind === 'receivable' ? t('PIUTANG · UANG DI ORANG', 'RECEIVABLE') : t('UTANG SAYA', 'MY DEBT');
  const statusLabel = item.status === 'settled' ? t('LUNAS', 'SETTLED') : t('AKTIF', 'ACTIVE');
  const billNumberLabel =
    installmentCount > 0
      ? t(`Angsuran ke-${installmentCount}`, `Payment #${installmentCount}`)
      : t('Belum ada angsuran', 'No payments yet');

  drawCardModalHeader(
    ctx,
    W,
    item.colorTheme,
    kindLabel,
    item.personOrEntity,
    item.title,
    `${statusLabel} · ${billNumberLabel}`
  );

  const xL = 28;
  const xR = W - 28;
  let y = 204;

  // Progress bar + installment pill row
  ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'left';
  ctx.fillText(
    t(`Progress Pelunasan (${pct}%)`, `Payoff Progress (${pct}%)`),
    xL,
    y
  );
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = item.kind === 'receivable' ? '#059669' : '#e11d48';
  ctx.textAlign = 'right';
  ctx.fillText(billNumberLabel, xR, y);

  y += 12;
  roundRectPath(ctx, xL, y, xR - xL, 12, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  if (pct > 0) {
    roundRectPath(ctx, xL, y, Math.max(12, ((xR - xL) * pct) / 100), 12, 6);
    ctx.fillStyle = item.kind === 'receivable' ? '#059669' : '#0284c7';
    ctx.fill();
  }

  // 3 Summary Metric Cards: Total | Terbayar | Sisa
  y += 28;
  const boxGap = 10;
  const boxW = (xR - xL - boxGap * 2) / 3;
  const stats = [
    { label: t('Total Awal', 'Initial Total'), val: `Rp ${formatNumberID(item.totalAmount)}`, bg: '#f8fafc', fg: '#0f172a' },
    { label: t('Sudah Dibayar', 'Paid So Far'), val: `Rp ${formatNumberID(item.paidAmount)}`, bg: '#ecfdf5', fg: '#059669' },
    {
      label: item.kind === 'receivable' ? t('Sisa Piutang', 'Remaining Due') : t('Sisa Utang', 'Remaining Debt'),
      val: `Rp ${formatNumberID(remaining)}`,
      bg: item.status === 'settled' ? '#ecfdf5' : '#fff1f2',
      fg: item.status === 'settled' ? '#059669' : '#e11d48',
    },
  ];
  stats.forEach((st, i) => {
    const bx = xL + i * (boxW + boxGap);
    roundRectPath(ctx, bx, y, boxW, 68, 14);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(st.label, bx + 12, y + 23);

    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = st.fg;
    drawEllipsisText(ctx, st.val, bx + 12, y + 48, boxW - 24, 'left');
  });

  y += 96;
  drawKeyValueRow(ctx, t('Tanggal Catat', 'Recorded Date'), formatFullDateID(item.dateISO), xL, xR, y);
  y += 28;
  drawKeyValueRow(
    ctx,
    t('Jatuh Tempo', 'Due Date'),
    item.dueDateISO ? formatFullDateID(item.dueDateISO) : t('Fleksibel', 'Flexible'),
    xL,
    xR,
    y
  );
  y += 28;
  drawKeyValueRow(
    ctx,
    t('Rekening / Sumber', 'Account / Source'),
    item.cardName || t('Umum', 'General'),
    xL,
    xR,
    y
  );

  if (item.notes) {
    y += 26;
    roundRectPath(ctx, xL, y, xR - xL, 36, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    drawEllipsisText(ctx, `${t('Catatan:', 'Note:')} ${item.notes}`, xL + 12, y + 22, xR - xL - 24, 'left');
    y += 48;
  } else {
    y += 28;
  }

  y = drawHistorySection(
    ctx,
    item.history || [],
    xL,
    xR,
    y,
    t('Riwayat Pembayaran Terakhir', 'Recent Payment History'),
    t('Belum ada riwayat pembayaran', 'No payment history yet')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`FinLog · ${formatFullDateID(new Date().toISOString().slice(0, 10))}`, W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-${item.kind}-${sanitizeFilename(item.personOrEntity)}.png`,
    t('Ringkasan Utang / Piutang FinLog', 'FinLog Debt / Receivable Card')
  );
}

/**
 * 3. INSTALLMENT PNG ("Cicilan ke-X dari Y")
 */
export async function generateInstallmentPng(
  item: InstallmentPlan,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const remainingMonths = Math.max(0, item.tenorMonths - item.paidMonths);
  const remainingAmount = remainingMonths * item.monthlyAmount;
  const paidTotal = item.paidMonths * item.monthlyAmount;
  const pct = item.tenorMonths > 0 ? Math.min(100, Math.round((item.paidMonths / item.tenorMonths) * 100)) : 0;
  const recentRows = Math.max(1, Math.min(4, (item.history || []).length));

  const W = 560;
  const H = 560 + recentRows * 50 + (item.notes ? 44 : 0);
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const badgeText =
    remainingMonths === 0
      ? t('LUNAS', 'PAID OFF')
      : t(`Cicilan ${item.paidMonths}/${item.tenorMonths}`, `Term ${item.paidMonths}/${item.tenorMonths}`);

  drawCardModalHeader(
    ctx,
    W,
    item.colorTheme,
    `${item.provider} · ${t('RENCANA CICILAN', 'INSTALLMENT PLAN')}`,
    item.title,
    `${t('Jatuh tempo tgl', 'Due every')} ${item.dueDay} ${t('tiap bulan', 'monthly')} · ${t('Bunga', 'Rate')} ${item.interestRatePct}%`,
    badgeText
  );

  const xL = 28;
  const xR = W - 28;
  let y = 204;

  ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'left';
  ctx.fillText(
    t(`Cicilan ke-${item.paidMonths} dari ${item.tenorMonths} (${pct}%)`, `Installment ${item.paidMonths} of ${item.tenorMonths} (${pct}%)`),
    xL,
    y
  );
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0284c7';
  ctx.textAlign = 'right';
  ctx.fillText(t(`Sisa ${remainingMonths} bln`, `${remainingMonths} mos left`), xR, y);

  y += 12;
  roundRectPath(ctx, xL, y, xR - xL, 12, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  if (pct > 0) {
    roundRectPath(ctx, xL, y, Math.max(12, ((xR - xL) * pct) / 100), 12, 6);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
  }

  y += 28;
  const boxGap = 10;
  const boxW = (xR - xL - boxGap * 2) / 3;
  const stats = [
    { label: t('Angsuran / Bln', 'Monthly'), val: `Rp ${formatNumberID(item.monthlyAmount)}`, bg: '#f8fafc', fg: '#0f172a' },
    { label: t('Sudah Terbayar', 'Paid Total'), val: `Rp ${formatNumberID(paidTotal)}`, bg: '#ecfdf5', fg: '#059669' },
    { label: t('Sisa Tagihan', 'Remaining'), val: `Rp ${formatNumberID(remainingAmount)}`, bg: '#fff1f2', fg: '#e11d48' },
  ];
  stats.forEach((st, i) => {
    const bx = xL + i * (boxW + boxGap);
    roundRectPath(ctx, bx, y, boxW, 68, 14);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(st.label, bx + 12, y + 23);

    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = st.fg;
    drawEllipsisText(ctx, st.val, bx + 12, y + 48, boxW - 24, 'left');
  });

  y += 96;
  drawKeyValueRow(ctx, t('Total Nilai Barang / Pinjaman', 'Total Principal'), `Rp ${formatNumberID(item.totalAmount)}`, xL, xR, y);
  y += 28;
  drawKeyValueRow(ctx, t('Tanggal Mulai', 'Start Date'), formatFullDateID(item.startDateISO), xL, xR, y);
  y += 28;
  drawKeyValueRow(ctx, t('Penyedia / PayLater', 'Provider'), item.provider, xL, xR, y);

  if (item.notes) {
    y += 26;
    roundRectPath(ctx, xL, y, xR - xL, 36, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    drawEllipsisText(ctx, `${t('Catatan:', 'Note:')} ${item.notes}`, xL + 12, y + 22, xR - xL - 24, 'left');
    y += 48;
  } else {
    y += 28;
  }

  y = drawHistorySection(
    ctx,
    item.history || [],
    xL,
    xR,
    y,
    t('Riwayat Cicilan Terakhir', 'Recent Installment History'),
    t('Belum ada pembayaran tercatat', 'No recorded installments yet')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`FinLog · ${formatFullDateID(new Date().toISOString().slice(0, 10))}`, W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-cicilan-${sanitizeFilename(item.title)}.png`,
    t('Ringkasan Cicilan FinLog', 'FinLog Installment Summary')
  );
}

/**
 * 4. SPLIT BILL PNG
 */
export async function generateSplitBillPng(
  item: SplitBillItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const unpaidTotal = item.participants.filter((p) => !p.isPaid).reduce((s, p) => s + p.amount, 0);
  const paidCount = item.participants.filter((p) => p.isPaid).length;
  const rows = Math.max(1, item.participants.length);

  const W = 560;
  const H = 370 + rows * 52 + (item.notes ? 44 : 0);
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  drawCardModalHeader(
    ctx,
    W,
    item.colorTheme,
    `SPLIT BILL · ${item.merchant}`,
    item.title,
    `${formatFullDateID(item.dateISO)} · ${item.cardName || 'PayLater'}`,
    `${paidCount}/${item.participants.length} ${t('Lunas', 'Paid')}`
  );

  const xL = 28;
  const xR = W - 28;
  let y = 204;

  const boxGap = 10;
  const boxW = (xR - xL - boxGap * 2) / 3;
  const stats = [
    { label: t('Total Tagihan', 'Total Bill'), val: `Rp ${formatNumberID(item.totalAmount)}`, bg: '#f8fafc', fg: '#0f172a' },
    { label: t('Porsi Saya', 'My Share'), val: `Rp ${formatNumberID(item.myShare)}`, bg: '#f0f9ff', fg: '#0284c7' },
    { label: t('Belum Lunas', 'Unpaid Friends'), val: `Rp ${formatNumberID(unpaidTotal)}`, bg: unpaidTotal === 0 ? '#ecfdf5' : '#fffbeb', fg: unpaidTotal === 0 ? '#059669' : '#d97706' },
  ];
  stats.forEach((st, i) => {
    const bx = xL + i * (boxW + boxGap);
    roundRectPath(ctx, bx, y, boxW, 68, 14);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(st.label, bx + 12, y + 23);

    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = st.fg;
    drawEllipsisText(ctx, st.val, bx + 12, y + 48, boxW - 24, 'left');
  });

  y += 92;
  if (item.notes) {
    roundRectPath(ctx, xL, y, xR - xL, 36, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    drawEllipsisText(ctx, `${t('Catatan:', 'Note:')} ${item.notes}`, xL + 12, y + 22, xR - xL - 24, 'left');
    y += 50;
  }

  ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(t('RINCIAN PESERTA PATUNGAN', 'PARTICIPANTS BREAKDOWN'), xL, y);
  y += 14;

  for (const p of item.participants) {
    roundRectPath(ctx, xL, y, xR - xL, 44, 12);
    ctx.fillStyle = p.isPaid ? '#ecfdf5' : '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = p.isPaid ? '#a7f3d0' : '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0f172a';
    drawEllipsisText(ctx, p.name, xL + 14, y + 27, 200, 'left');

    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'right';
    ctx.fillText(`Rp ${formatNumberID(p.amount)}`, xR - 92, y + 27);

    roundRectPath(ctx, xR - 82, y + 10, 70, 24, 12);
    ctx.fillStyle = p.isPaid ? '#059669' : '#f59e0b';
    ctx.fill();
    ctx.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(p.isPaid ? t('LUNAS', 'PAID') : t('BELUM', 'PENDING'), xR - 47, y + 26);

    y += 50;
  }

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`FinLog · ${formatFullDateID(item.dateISO)}`, W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-splitbill-${sanitizeFilename(item.title)}.png`,
    t('Ringkasan Split Bill FinLog', 'FinLog Split Bill Card')
  );
}

/**
 * 5. BILL PNG ("Tagihan Rutin")
 */
export async function generateBillPng(
  bill: BillItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const recentRows = Math.max(1, Math.min(3, (bill.history || []).length));
  const W = 540;
  const H = 430 + recentRows * 50;
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  drawCardModalHeader(
    ctx,
    W,
    bill.colorTheme || 'sky',
    `${bill.provider || bill.category} · ${t('TAGIHAN RUTIN', 'RECURRING BILL')}`,
    bill.name,
    `${t('Jatuh Tempo Tgl', 'Due Day')} ${bill.dueDay} · ${bill.frequency === 'yearly' ? t('Tahunan', 'Yearly') : t('Bulanan', 'Monthly')}`,
    bill.isPaid ? t('LUNAS', 'PAID') : t('BELUM LUNAS', 'UNPAID')
  );

  const xL = 28;
  const xR = W - 28;
  let y = 212;

  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(t('NOMINAL TAGIHAN', 'BILL AMOUNT'), xL, y);
  y += 32;
  ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(`Rp ${formatNumberID(bill.amount)}`, xL, y);

  y += 28;
  drawKeyValueRow(ctx, t('Kategori', 'Category'), bill.category, xL, xR, y);
  y += 28;
  drawKeyValueRow(ctx, t('Sumber Pembayaran', 'Payment Source'), bill.cardName || bill.platform || '-', xL, xR, y);
  y += 28;
  drawKeyValueRow(ctx, 'Auto-Debit', bill.autoDebit ? t('Aktif', 'Enabled') : t('Manual', 'Manual'), xL, xR, y);
  y += 34;

  y = drawHistorySection(
    ctx,
    bill.history || [],
    xL,
    xR,
    y,
    t('Riwayat Pembayaran', 'Payment History'),
    t('Belum ada riwayat pembayaran tagihan ini', 'No payment history recorded yet')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`FinLog · ${t('Pengingat Tagihan Cerdas', 'Smart Bill Tracker')}`, W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-tagihan-${sanitizeFilename(bill.name)}.png`,
    t('Ringkasan Tagihan FinLog', 'FinLog Bill Card')
  );
}

/**
 * 6. GOAL / POCKET PNG ("Kantung & Goals")
 */
export async function generateGoalPng(
  goal: GoalItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const pct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100)) : 0;
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const recentRows = Math.max(1, Math.min(3, (goal.history || []).length));

  const W = 540;
  const H = 470 + recentRows * 50;
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  drawCardModalHeader(
    ctx,
    W,
    goal.colorTheme || 'emerald',
    goal.kind === 'pocket' ? t('KANTUNG KEUANGAN', 'SAVINGS POCKET') : t('TARGET TABUNGAN', 'SAVINGS GOAL'),
    goal.name,
    goal.subtitle || `${t('Target', 'Target')}: ${goal.targetDateLabel}`,
    `${pct}%`
  );

  const xL = 28;
  const xR = W - 28;
  let y = 204;

  ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'left';
  ctx.fillText(t('Dana Terkumpul', 'Total Saved'), xL, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.fillText(`${pct}% ${t('tercapai', 'reached')}`, xR, y);

  y += 12;
  roundRectPath(ctx, xL, y, xR - xL, 12, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  if (pct > 0) {
    roundRectPath(ctx, xL, y, Math.max(12, ((xR - xL) * pct) / 100), 12, 6);
    ctx.fillStyle = '#059669';
    ctx.fill();
  }

  y += 28;
  const boxGap = 10;
  const boxW = (xR - xL - boxGap * 2) / 3;
  const stats = [
    { label: t('Terkumpul', 'Saved'), val: `Rp ${formatNumberID(goal.savedAmount)}`, bg: '#ecfdf5', fg: '#059669' },
    { label: t('Target Dana', 'Target'), val: `Rp ${formatNumberID(goal.targetAmount)}`, bg: '#f8fafc', fg: '#0f172a' },
    { label: t('Sisa Kurang', 'Remaining'), val: `Rp ${formatNumberID(remaining)}`, bg: '#f0f9ff', fg: '#0284c7' },
  ];
  stats.forEach((st, i) => {
    const bx = xL + i * (boxW + boxGap);
    roundRectPath(ctx, bx, y, boxW, 68, 14);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(st.label, bx + 12, y + 23);

    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = st.fg;
    drawEllipsisText(ctx, st.val, bx + 12, y + 48, boxW - 24, 'left');
  });

  y += 96;
  drawKeyValueRow(ctx, t('Rencana Setoran / Bln', 'Monthly Plan'), `Rp ${formatNumberID(goal.monthlyPlan)}`, xL, xR, y);
  y += 28;
  drawKeyValueRow(ctx, t('Estimasi Selesai', 'Target Date'), goal.targetDateLabel, xL, xR, y);
  y += 34;

  y = drawHistorySection(
    ctx,
    goal.history || [],
    xL,
    xR,
    y,
    t('Riwayat Setoran & Penarikan', 'Contribution History'),
    t('Belum ada riwayat setoran tercatat', 'No contribution history yet')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('FinLog · Kantung & Goals', W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-goal-${sanitizeFilename(goal.name)}.png`,
    t('Ringkasan Kantung & Goals FinLog', 'FinLog Pocket & Goal Card')
  );
}

/**
 * 7. CARD ACCOUNT PNG (Wallet / PayLater Card Snapshot)
 */
export async function generateCardSummaryPng(
  card: CardAccount,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const recentRows = Math.max(1, Math.min(3, (card.history || []).length));
  const W = 540;
  const H = 450 + recentRows * 50;
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const isPayLater = card.type === 'paylater';
  drawCardModalHeader(
    ctx,
    W,
    card.themeVariant,
    `${card.bank} · ${isPayLater ? 'PAYLATER DIGITAL' : card.type === 'debit' ? t('KARTU DEBIT', 'DEBIT CARD') : t('DOMPET / LAINNYA', 'WALLET')}`,
    card.name,
    isPayLater && card.dueDay
      ? `${t('Jatuh tempo tgl', 'Due date')} ${card.dueDay} · ${t('Bunga', 'Interest')} ${card.interestRate ?? 0}%`
      : card.openedDateISO
      ? `${t('Aktif sejak', 'Active since')} ${formatFullDateID(card.openedDateISO)}`
      : t('Kartu Aktif', 'Active Account'),
    card.currency
  );

  const xL = 28;
  const xR = W - 28;
  let y = 206;

  const boxGap = 10;
  const boxW = (xR - xL - boxGap * 2) / 3;
  const stats = [
    {
      label: isPayLater ? t('Sisa Limit', 'Avail Limit') : t('Saldo Saat Ini', 'Current Balance'),
      val: `Rp ${formatNumberID(card.balance)}`,
      bg: '#f0f9ff',
      fg: '#0284c7',
    },
    {
      label: isPayLater ? t('Tagihan Bln Ini', 'Used This Month') : t('Masuk Bln Ini', 'Money In'),
      val: `Rp ${formatNumberID(isPayLater ? card.usedThisMonth : card.moneyIn)}`,
      bg: isPayLater ? '#fff1f2' : '#ecfdf5',
      fg: isPayLater ? '#e11d48' : '#059669',
    },
    {
      label: isPayLater ? t('Total Limit', 'Total Limit') : t('Keluar Bln Ini', 'Money Out'),
      val: `Rp ${formatNumberID(isPayLater ? card.limitAmount : card.usedThisMonth)}`,
      bg: '#f8fafc',
      fg: '#0f172a',
    },
  ];
  stats.forEach((st, i) => {
    const bx = xL + i * (boxW + boxGap);
    roundRectPath(ctx, bx, y, boxW, 68, 14);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(st.label, bx + 12, y + 23);

    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = st.fg;
    drawEllipsisText(ctx, st.val, bx + 12, y + 48, boxW - 24, 'left');
  });

  y += 94;
  drawKeyValueRow(ctx, 'Bank / Provider', card.bank, xL, xR, y);
  y += 28;
  drawKeyValueRow(
    ctx,
    isPayLater ? t('Tanggal Jatuh Tempo', 'Due Day') : t('Saldo Awal Bulan', 'Start of Month'),
    isPayLater ? `${t('Tanggal', 'Day')} ${card.dueDay ?? 25}` : `Rp ${formatNumberID(card.startOfMonthBalance)}`,
    xL,
    xR,
    y
  );
  y += 34;

  y = drawHistorySection(
    ctx,
    card.history || [],
    xL,
    xR,
    y,
    t('Mutasi Kartu Terakhir', 'Recent Card Activity'),
    t('Belum ada riwayat transaksi pada kartu ini', 'No recent card activity')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('FinLog · Dompet & PayLater Digital', W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-kartu-${sanitizeFilename(card.name)}.png`,
    t('Ringkasan Kartu FinLog', 'FinLog Card Summary')
  );
}

/**
 * 8. ASSET / PORTFOLIO PNG
 */
export async function generateAssetPng(
  asset: AssetItem,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const recentRows = Math.max(1, Math.min(3, (asset.history || []).length));
  const W = 540;
  const H = 430 + recentRows * 50;
  const { canvas, ctx } = createHiResCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  drawCardModalHeader(
    ctx,
    W,
    asset.colorTheme || 'indigo',
    `${t('ASET', 'ASSET')} · ${asset.group.toUpperCase()}`,
    asset.name,
    asset.subtitle || asset.currencyCode,
    asset.currencyCode
  );

  const xL = 28;
  const xR = W - 28;
  let y = 212;

  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(t('VALUASI TERKINI (IDR)', 'CURRENT VALUATION (IDR)'), xL, y);
  y += 32;
  ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(`Rp ${formatNumberID(asset.valueIdr)}`, xL, y);

  y += 28;
  drawKeyValueRow(
    ctx,
    t('Nilai Mata Uang Asli', 'Native Amount'),
    `${formatNumberID(asset.nativeAmount)} ${asset.currencyCode}`,
    xL,
    xR,
    y
  );
  y += 28;

  if (asset.investedIdr !== undefined) {
    const gain = asset.valueIdr - asset.investedIdr;
    drawKeyValueRow(
      ctx,
      t('Modal Disetor', 'Invested Capital'),
      `Rp ${formatNumberID(asset.investedIdr)}`,
      xL,
      xR,
      y
    );
    y += 28;
    drawKeyValueRow(
      ctx,
      t('Keuntungan / Selisih', 'Unrealized Gain'),
      `${gain >= 0 ? '+' : ''}Rp ${formatNumberID(gain)}`,
      xL,
      xR,
      y,
      '#64748b',
      gain >= 0 ? '#059669' : '#e11d48'
    );
    y += 28;
  } else {
    drawKeyValueRow(
      ctx,
      t('Tanggal Perolehan', 'Acquired Date'),
      asset.acquiredDateISO ? formatFullDateID(asset.acquiredDateISO) : '-',
      xL,
      xR,
      y
    );
    y += 28;
  }

  y += 6;
  y = drawHistorySection(
    ctx,
    asset.history || [],
    xL,
    xR,
    y,
    t('Riwayat Valuasi Aset', 'Valuation History'),
    t('Belum ada riwayat perubahan nilai aset', 'No valuation history yet')
  );

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('FinLog · Aset & Portofolio', W / 2, H - 16);

  return finalizeCanvas(
    canvas,
    `finlog-aset-${sanitizeFilename(asset.name)}.png`,
    t('Ringkasan Aset FinLog', 'FinLog Asset Snapshot')
  );
}

/**
 * 9. MONTHLY & ANNUAL ACHIEVEMENT RECAP INFOGRAPHIC POSTER PNG
 */
export async function generatePeriodRecapPng(
  recap: PeriodAchievementRecap,
  workspaceName: string,
  lang: LanguageCode = 'id'
): Promise<GeneratedPngResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const isYearly = recap.kind === 'yearly';
  const W = 540;
  const H = 940;

  const { canvas, ctx } = createHiResCanvas(W, H);

  // Subtle light slate canvas background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#eef2f7');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Main Poster Card
  const px = 20;
  const py = 20;
  const pw = W - 40;
  const ph = H - 40;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, px, py, pw, ph, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Clip inner poster
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, 28);
  ctx.clip();

  // Hero Header Band
  const heroH = 228;
  const heroGrad = ctx.createLinearGradient(px, py, px + pw, py + heroH);
  if (isYearly) {
    heroGrad.addColorStop(0, '#090d1f');
    heroGrad.addColorStop(0.55, '#1e1b4b');
    heroGrad.addColorStop(1, '#065f46');
  } else {
    heroGrad.addColorStop(0, '#0f172a');
    heroGrad.addColorStop(0.55, '#0369a1');
    heroGrad.addColorStop(1, '#059669');
  }
  ctx.fillStyle = heroGrad;
  ctx.fillRect(px, py, pw, heroH);

  // Subtle geometric ring accents in header
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px + pw - 36, py + 44, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + pw - 36, py + 44, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Top Header Row: FinLog Emblem + Workspace · Period Label
  drawFinLogBadge(ctx, px + 24, py + 24, 34, false);
  ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('FinLog', px + 66, py + 40);

  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  drawEllipsisText(
    ctx,
    `${workspaceName} · ${isYearly ? t('REKAP TAHUNAN', 'ANNUAL RECAP') : t('REKAP BULANAN', 'MONTHLY RECAP')}`,
    px + 66,
    py + 55,
    pw - 110
  );

  // Period Title
  const periodTitle = lang === 'en' ? recap.periodLabelEn : recap.periodLabelId;
  ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  drawEllipsisText(ctx, periodTitle, px + 24, py + 98, pw - 48);

  // Net Cashflow / Savings Hero Callout
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = isYearly ? '#fde68a' : '#a7f3d0';
  ctx.fillText(
    recap.netCashflow >= 0
      ? t('SURPLUS ARUS KAS BERSIH', 'NET CASHFLOW SURPLUS')
      : t('SELISIH ARUS KAS', 'NET CASHFLOW'),
    px + 24,
    py + 128
  );

  ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const netSign = recap.netCashflow >= 0 ? '+' : '-';
  ctx.fillText(
    `${netSign}Rp ${formatNumberID(Math.abs(recap.netCashflow))}`,
    px + 24,
    py + 164
  );

  // Hero Bottom Strip (Savings Rate · Net Worth · Transactions)
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  drawEllipsisText(
    ctx,
    `${t('Rasio Tabungan', 'Savings Rate')} ${recap.savingsRatePct}%  ·  ${t('Kekayaan', 'Net Worth')} ${formatCompactID(recap.endNetWorth)}  ·  ${recap.txCount} ${t('aktivitas', 'entries')}`,
    px + 24,
    py + 198,
    pw - 48
  );

  // KPI Trio Cards
  const cardTop = py + heroH + 18;
  const innerX = px + 20;
  const innerW = pw - 40;
  const kpiGap = 10;
  const kpiW = (innerW - kpiGap * 2) / 3;
  const kpiH = 74;

  const kpis = [
    {
      label: t('PEMASUKAN', 'INCOME'),
      value: formatCompactID(recap.totalIncome),
      bg: '#ecfdf5',
      border: '#a7f3d0',
      valColor: '#047857',
    },
    {
      label: t('PENGELUARAN', 'SPENDING'),
      value: formatCompactID(recap.totalExpense),
      bg: '#fff1f2',
      border: '#fecdd3',
      valColor: '#be123c',
    },
    {
      label: t('RATA-RATA/HARI', 'AVG / DAY'),
      value: formatCompactID(recap.avgDailySpend),
      bg: '#f0f9ff',
      border: '#bae6fd',
      valColor: '#0369a1',
    },
  ];

  kpis.forEach((k, idx) => {
    const kx = innerX + idx * (kpiW + kpiGap);
    roundRectPath(ctx, kx, cardTop, kpiW, kpiH, 16);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = k.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(k.label, kx + 12, cardTop + 24);

    ctx.font = '800 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = k.valColor;
    drawEllipsisText(ctx, k.value, kx + 12, cardTop + 52, kpiW - 24);
  });

  // Infographic Chart Box: Cashflow & Net Worth Trend
  const chartBoxY = cardTop + kpiH + 16;
  const chartBoxH = 196;
  roundRectPath(ctx, innerX, chartBoxY, innerW, chartBoxH, 18);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(
    isYearly
      ? t('Grafik Arus Kas & Kekayaan 12 Bulan', '12-Month Cashflow & Net Worth Chart')
      : t('Pola Mingguan & Kekayaan Bersih', 'Weekly Cashflow & Net Worth Trend'),
    innerX + 16,
    chartBoxY + 26
  );

  // Legend inline right
  ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#10b981';
  ctx.fillRect(innerX + innerW - 156, chartBoxY + 18, 8, 8);
  ctx.fillStyle = '#475569';
  ctx.fillText(t('Masuk', 'In'), innerX + innerW - 144, chartBoxY + 25);

  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(innerX + innerW - 104, chartBoxY + 18, 8, 8);
  ctx.fillStyle = '#475569';
  ctx.fillText(t('Keluar', 'Out'), innerX + innerW - 92, chartBoxY + 25);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(innerX + innerW - 50, chartBoxY + 21, 10, 2.5);
  ctx.fillStyle = '#475569';
  ctx.fillText('NW', innerX + innerW - 36, chartBoxY + 25);

  // Draw Bars + NetWorth Curve
  const plotX = innerX + 18;
  const plotY = chartBoxY + 46;
  const plotW = innerW - 36;
  const plotH = 112;
  const pts = recap.chartPoints;
  const maxFlow = Math.max(
    1,
    ...pts.map((p) => Math.max(p.income, p.expense))
  );
  const nwVals = pts.map((p) => p.netWorth);
  const minNw = Math.min(...nwVals);
  const maxNw = Math.max(...nwVals);
  const nwSpan = Math.max(1, maxNw - minNw);

  // Subtle horizontal gridlines
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  [0.25, 0.5, 0.75, 1].forEach((frac) => {
    const gy = plotY + plotH * frac;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  });

  const colW = plotW / Math.max(1, pts.length);
  const barW = Math.min(14, Math.max(5, colW * 0.28));

  pts.forEach((p, idx) => {
    const cx = plotX + idx * colW + colW / 2;
    const inH = Math.max(2, (p.income / maxFlow) * (plotH - 10));
    const exH = Math.max(2, (p.expense / maxFlow) * (plotH - 10));

    // Income bar
    roundRectPath(ctx, cx - barW - 1.5, plotY + plotH - inH, barW, inH, 3);
    ctx.fillStyle = '#10b981';
    ctx.fill();

    // Expense bar
    roundRectPath(ctx, cx + 1.5, plotY + plotH - exH, barW, exH, 3);
    ctx.fillStyle = '#fb7185';
    ctx.fill();

    // Month/week label
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, cx, plotY + plotH + 18);
  });

  // Net Worth Line Overlay
  if (pts.length > 1 && maxNw > 0) {
    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const cx = plotX + idx * colW + colW / 2;
      const norm = nwSpan > 1 ? (p.netWorth - minNw) / nwSpan : 0.5;
      const cy = plotY + plotH - 14 - norm * (plotH - 34);
      if (idx === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();

    pts.forEach((p, idx) => {
      const cx = plotX + idx * colW + colW / 2;
      const norm = nwSpan > 1 ? (p.netWorth - minNw) / nwSpan : 0.5;
      const cy = plotY + plotH - 14 - norm * (plotH - 34);
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
    ctx.restore();
  }

  // Top Spending Categories Breakdown
  const catBoxY = chartBoxY + chartBoxH + 16;
  const catBoxH = 186;
  roundRectPath(ctx, innerX, catBoxY, innerW, catBoxH, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(
    t('Distribusi Kategori Pengeluaran Teratas', 'Top Spending Category Breakdown'),
    innerX + 16,
    catBoxY + 26
  );

  // Stacked Horizontal Proportion Bar
  const segX = innerX + 16;
  const segY = catBoxY + 38;
  const segW = innerW - 32;
  const segH = 14;
  roundRectPath(ctx, segX, segY, segW, segH, 7);
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();

  if (recap.topCategories.length > 0) {
    ctx.save();
    roundRectPath(ctx, segX, segY, segW, segH, 7);
    ctx.clip();
    let curX = segX;
    recap.topCategories.forEach((cat) => {
      const sliceW = Math.max(4, (cat.pct / 100) * segW);
      ctx.fillStyle = cat.color;
      ctx.fillRect(curX, segY, sliceW, segH);
      curX += sliceW;
    });
    ctx.restore();

    let rowY = catBoxY + 74;
    recap.topCategories.slice(0, 4).forEach((cat) => {
      ctx.beginPath();
      ctx.arc(innerX + 22, rowY - 4, 5, 0, Math.PI * 2);
      ctx.fillStyle = cat.color;
      ctx.fill();

      ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      drawEllipsisText(ctx, cat.category, innerX + 35, rowY, 210);

      ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${formatCompactID(cat.amount)} (${cat.pct}%)`,
        innerX + innerW - 16,
        rowY
      );
      rowY += 26;
    });
  } else {
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(
      t('Belum ada transaksi pengeluaran pada periode ini', 'No expense transactions logged in this period'),
      innerX + innerW / 2,
      catBoxY + 110
    );
  }

  // Pencapaian Utama (2x2 Milestone Cards)
  const achY = catBoxY + catBoxH + 16;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(
    t('Pencapaian & Tonggak Keuangan', 'Financial Milestones & Achievements'),
    innerX,
    achY + 14
  );

  const milestones = [
    {
      title: t('Kekayaan Bersih', 'Net Worth Growth'),
      value: `${recap.netWorthDelta >= 0 ? '+' : '-'}${formatCompactID(Math.abs(recap.netWorthDelta))}`,
      sub: `${recap.netWorthDeltaPct >= 0 ? '+' : ''}${recap.netWorthDeltaPct}% · ${formatCompactID(recap.endNetWorth)}`,
      accent: '#0284c7',
      bg: '#f0f9ff',
    },
    {
      title: t('Kantung & Goals', 'Pockets & Goals'),
      value: `${recap.goalsPct}% ${t('Tercapai', 'Funded')}`,
      sub: `${formatCompactID(recap.goalsSavedTotal)} · ${recap.topGoalName}`,
      accent: '#059669',
      bg: '#ecfdf5',
    },
    {
      title: t('Tagihan Lunas', 'Bills Settled'),
      value: `${recap.billsPaidCount} / ${recap.billsTotalCount}`,
      sub: t('Komitmen tagihan rutin', 'Recurring bills settled'),
      accent: '#d97706',
      bg: '#fffbeb',
    },
    {
      title: t('Pelunasan & Cicilan', 'Debt & Installments'),
      value: `${recap.installmentsPaidMonthsTotal}/${Math.max(1, recap.installmentsTenorMonthsTotal)} ${t('Bln', 'Mo')}`,
      sub: `${t('Utang terbayar', 'Debt paid')}: ${formatCompactID(recap.debtPaidTotal)}`,
      accent: '#7c3aed',
      bg: '#f5f3ff',
    },
  ];

  const mGap = 10;
  const mW = (innerW - mGap) / 2;
  const mH = 74;
  milestones.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const mx = innerX + col * (mW + mGap);
    const my = achY + 24 + row * (mH + mGap);

    roundRectPath(ctx, mx, my, mW, mH, 16);
    ctx.fillStyle = m.bg;
    ctx.fill();

    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'left';
    ctx.fillText(m.title, mx + 14, my + 21);

    ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = m.accent;
    drawEllipsisText(ctx, m.value, mx + 14, my + 43, mW - 28);

    ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748b';
    drawEllipsisText(ctx, m.sub, mx + 14, my + 60, mW - 28);
  });

  // Footer
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(
    `FinLog · ${t('Ringkasan Otomatis Pergantian Periode', 'Automated Period Achievement Report')} · ${formatFullDateID(new Date().toISOString().slice(0, 10))}`,
    W / 2,
    py + ph - 16
  );

  ctx.restore();

  return finalizeCanvas(
    canvas,
    `finlog-rekap-${recap.kind}-${sanitizeFilename(recap.periodKey)}.png`,
    t(`Infografis ${recap.periodLabelId}`, `${recap.periodLabelEn} Infographic`)
  );
}

export function triggerPngDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function sharePngFile(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded'> {
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title,
        text,
        files: [file],
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }
  triggerPngDownload(blob, filename);
  return 'downloaded';
}
