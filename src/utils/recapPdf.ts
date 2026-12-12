import { jsPDF } from 'jspdf';
import type { FinanceState } from '../types/finance';
import { formatCompactID, formatFullDateID, formatNumberID } from './format';
import type { LanguageCode } from './i18n';
import type { PeriodAchievementRecap } from './periodRecap';

export interface GeneratedPdfResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
  title: string;
  pageCount: number;
  previewPages: string[];
}

const PAGE_W = 794;
const PAGE_H = 1123; // A4 ratio (210:297)
const SCALE = 2; // 1588x2246 px high-res A4 pages
const PAD_X = 42;
const INNER_W = PAGE_W - PAD_X * 2; // 710
const TOP_CONT = 68;
const BOTTOM_LIMIT = PAGE_H - 52; // Leave room for footer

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
  maxLines = 4
): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    const last = lines[maxLines - 1];
    let trimmed = last;
    while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    lines[maxLines - 1] = `${trimmed}...`;
  }
  return lines;
}

function drawFinLogBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  onDark = false
) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  if (onDark) {
    grad.addColorStop(0, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0.12)');
  } else {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e3a8a');
    grad.addColorStop(1, '#0284c7');
  }
  roundRectPath(ctx, x, y, size, size, size * 0.28);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.8, size * 0.08);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.34, y + size * 0.72);
  ctx.lineTo(x + size * 0.34, y + size * 0.3);
  ctx.lineTo(x + size * 0.68, y + size * 0.3);
  ctx.moveTo(x + size * 0.34, y + size * 0.5);
  ctx.lineTo(x + size * 0.59, y + size * 0.5);
  ctx.stroke();

  ctx.strokeStyle = '#6ee7b7';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.49, y + size * 0.7);
  ctx.lineTo(x + size * 0.7, y + size * 0.49);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + size * 0.71, y + size * 0.48, size * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#6ee7b7';
  ctx.fill();
  ctx.restore();
}

function sanitizeFilename(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'laporan'
  );
}

interface PageCursor {
  pages: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[];
  ctx: CanvasRenderingContext2D;
  y: number;
  ensureSpace: (neededH: number, onNewPage?: () => void) => void;
  newPage: (onNewPage?: () => void) => void;
}

function createPageManager(
  workspaceName: string,
  periodTitle: string,
  reportSubtitle: string
): PageCursor {
  const pages: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[] = [];

  const allocatePage = (isFirst: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W * SCALE;
    canvas.height = PAGE_H * SCALE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    if (!isFirst) {
      // Running top header on page 2+
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, PAGE_W, 48);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 48);
      ctx.lineTo(PAGE_W, 48);
      ctx.stroke();

      drawFinLogBadge(ctx, PAD_X, 11, 26, false);
      ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.fillText('FinLog', PAD_X + 34, 28);

      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      drawEllipsisText(ctx, `· ${workspaceName} · ${reportSubtitle}`, PAD_X + 78, 28, 360, 'left');

      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#0284c7';
      drawEllipsisText(ctx, periodTitle, PAGE_W - PAD_X, 28, 220, 'right');
    }

    pages.push({ canvas, ctx });
    return ctx;
  };

  const firstCtx = allocatePage(true);

  const cursor: PageCursor = {
    pages,
    ctx: firstCtx,
    y: 34,
    newPage: (onNewPage) => {
      cursor.ctx = allocatePage(false);
      cursor.y = TOP_CONT;
      if (onNewPage) onNewPage();
    },
    ensureSpace: (neededH, onNewPage) => {
      if (cursor.y + neededH > BOTTOM_LIMIT) {
        cursor.newPage(onNewPage);
      }
    },
  };

  return cursor;
}

export async function generatePeriodRecapPdf(
  recap: PeriodAchievementRecap,
  state: FinanceState,
  workspaceName: string,
  lang: LanguageCode = 'id',
  hideAmounts = false
): Promise<GeneratedPdfResult> {
  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);
  const mask = (v: string) => (hideAmounts ? '••••••' : v);
  const isYearly = recap.kind === 'yearly';
  const periodTitle = lang === 'en' ? recap.periodLabelEn : recap.periodLabelId;
  const reportSubtitle = isYearly
    ? t('Laporan Keuangan Tahunan Lengkap', 'Complete Annual Financial Report')
    : t('Laporan Keuangan Bulanan Lengkap', 'Complete Monthly Financial Report');

  const pm = createPageManager(workspaceName, periodTitle, reportSubtitle);

  const drawSectionHeading = (title: string, rightNote?: string) => {
    pm.ensureSpace(34);
    const ctx = pm.ctx;
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.fillText(title, PAD_X, pm.y + 14);

    if (rightNote) {
      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      drawEllipsisText(ctx, rightNote, PAD_X + INNER_W, pm.y + 14, 240, 'right');
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, pm.y + 22);
    ctx.lineTo(PAD_X + INNER_W, pm.y + 22);
    ctx.stroke();

    pm.y += 30;
  };

  // =========================================================================
  // 1. HERO HEADER CARD
  // =========================================================================
  {
    const ctx = pm.ctx;
    const heroH = 204;
    const heroGrad = ctx.createLinearGradient(PAD_X, pm.y, PAD_X + INNER_W, pm.y + heroH);
    if (isYearly) {
      heroGrad.addColorStop(0, '#090d1f');
      heroGrad.addColorStop(0.55, '#1e1b4b');
      heroGrad.addColorStop(1, '#065f46');
    } else {
      heroGrad.addColorStop(0, '#0f172a');
      heroGrad.addColorStop(0.55, '#0369a1');
      heroGrad.addColorStop(1, '#059669');
    }

    ctx.save();
    roundRectPath(ctx, PAD_X, pm.y, INNER_W, heroH, 22);
    ctx.fillStyle = heroGrad;
    ctx.fill();
    ctx.clip();

    // Decorative circles
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(PAD_X + INNER_W - 44, pm.y + 42, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PAD_X + INNER_W - 44, pm.y + 42, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Brand row
    drawFinLogBadge(ctx, PAD_X + 24, pm.y + 22, 34, true);
    ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText('FinLog', PAD_X + 68, pm.y + 37);

    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    drawEllipsisText(
      ctx,
      `${workspaceName} · ${isYearly ? t('REKAP TAHUNAN', 'ANNUAL RECAP') : t('REKAP BULANAN', 'MONTHLY RECAP')}`,
      PAD_X + 68,
      pm.y + 52,
      360
    );

    // Date badge top-right
    const printedLabel = formatFullDateID(new Date().toISOString().slice(0, 10));
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'right';
    ctx.fillText(`${t('Dicetak', 'Printed')}: ${printedLabel}`, PAD_X + INNER_W - 24, pm.y + 39);

    // Period Title & Net Cashflow
    ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    drawEllipsisText(ctx, periodTitle, PAD_X + 24, pm.y + 90, INNER_W - 48);

    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = isYearly ? '#fde68a' : '#a7f3d0';
    ctx.fillText(
      recap.netCashflow >= 0
        ? t('SURPLUS ARUS KAS BERSIH', 'NET CASHFLOW SURPLUS')
        : t('SELISIH ARUS KAS BERSIH', 'NET CASHFLOW DEFICIT'),
      PAD_X + 24,
      pm.y + 114
    );

    const netSign = recap.netCashflow >= 0 ? '+' : '-';
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      mask(`${netSign}Rp ${formatNumberID(Math.abs(recap.netCashflow))}`),
      PAD_X + 24,
      pm.y + 148
    );

    // Savings rate on right
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'right';
    ctx.fillText(t('Rasio Tabungan', 'Savings Rate'), PAD_X + INNER_W - 24, pm.y + 122);
    ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(`${recap.savingsRatePct}%`, PAD_X + INNER_W - 24, pm.y + 148);

    // Income vs Expense proportional bar
    const barX = PAD_X + 24;
    const barY = pm.y + 164;
    const barW = INNER_W - 48;
    const totalFlow = recap.totalIncome + recap.totalExpense;
    const inRatio = totalFlow > 0 ? recap.totalIncome / totalFlow : 0.5;
    roundRectPath(ctx, barX, barY, barW, 10, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    if (totalFlow > 0) {
      ctx.save();
      roundRectPath(ctx, barX, barY, barW, 10, 5);
      ctx.clip();
      ctx.fillStyle = '#34d399';
      ctx.fillRect(barX, barY, barW * inRatio, 10);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(barX + barW * inRatio, barY, barW * (1 - inRatio), 10);
      ctx.restore();
    }

    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${t('Masuk', 'Income')}: ${mask(`Rp ${formatNumberID(recap.totalIncome)}`)}`,
      barX,
      pm.y + 190
    );
    ctx.textAlign = 'right';
    ctx.fillText(
      `${t('Keluar', 'Spending')}: ${mask(`Rp ${formatNumberID(recap.totalExpense)}`)}`,
      barX + barW,
      pm.y + 190
    );

    ctx.restore();
    pm.y += heroH + 16;
  }

  // =========================================================================
  // 2. KPI SUMMARY STRIP (4 CARDS)
  // =========================================================================
  {
    const kpiH = 66;
    pm.ensureSpace(kpiH + 16);
    const ctx = pm.ctx;
    const gap = 10;
    const colW = (INNER_W - gap * 3) / 4;
    const kpis = [
      {
        label: t('TOTAL PEMASUKAN', 'TOTAL INCOME'),
        val: mask(formatCompactID(recap.totalIncome)),
        sub: mask(`Rp ${formatNumberID(recap.totalIncome)}`),
        bg: '#ecfdf5',
        border: '#a7f3d0',
        fg: '#047857',
      },
      {
        label: t('TOTAL PENGELUARAN', 'TOTAL SPENDING'),
        val: mask(formatCompactID(recap.totalExpense)),
        sub: mask(`Rp ${formatNumberID(recap.totalExpense)}`),
        bg: '#fff1f2',
        border: '#fecdd3',
        fg: '#be123c',
      },
      {
        label: t('RATA-RATA / HARI', 'DAILY AVERAGE'),
        val: mask(formatCompactID(recap.avgDailySpend)),
        sub: `${recap.txCount} ${t('aktivitas', 'entries')}`,
        bg: '#f0f9ff',
        border: '#bae6fd',
        fg: '#0369a1',
      },
      {
        label: t('PAGU ANGGARAN', 'BUDGET USED'),
        val: `${recap.budgetAdherencePct}%`,
        sub: mask(formatCompactID(recap.budgetLimit)),
        bg: '#f8fafc',
        border: '#e2e8f0',
        fg: '#0f172a',
      },
    ];

    kpis.forEach((k, idx) => {
      const kx = PAD_X + idx * (colW + gap);
      roundRectPath(ctx, kx, pm.y, colW, kpiH, 14);
      ctx.fillStyle = k.bg;
      ctx.fill();
      ctx.strokeStyle = k.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '700 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText(k.label, kx + 12, pm.y + 19);

      ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = k.fg;
      drawEllipsisText(ctx, k.val, kx + 12, pm.y + 41, colW - 24);

      ctx.font = '600 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      drawEllipsisText(ctx, k.sub, kx + 12, pm.y + 56, colW - 24);
    });

    pm.y += kpiH + 18;
  }

  // =========================================================================
  // 3. CASHFLOW & NET WORTH CHART + BREAKDOWN TABLE
  // =========================================================================
  {
    const chartCardH = 202;
    pm.ensureSpace(chartCardH + 14);
    const ctx = pm.ctx;

    roundRectPath(ctx, PAD_X, pm.y, INNER_W, chartCardH, 16);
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
        ? t('Arus Kas & Pertumbuhan Kekayaan 12 Bulan', '12-Month Cashflow & Net Worth Curve')
        : t('Pola Arus Kas Mingguan & Kekayaan Bersih', 'Weekly Cashflow & Net Worth Trend'),
      PAD_X + 18,
      pm.y + 26
    );

    // Legend
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#10b981';
    ctx.fillRect(PAD_X + INNER_W - 180, pm.y + 18, 9, 9);
    ctx.fillStyle = '#475569';
    ctx.fillText(t('Masuk', 'In'), PAD_X + INNER_W - 166, pm.y + 26);

    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(PAD_X + INNER_W - 122, pm.y + 18, 9, 9);
    ctx.fillStyle = '#475569';
    ctx.fillText(t('Keluar', 'Out'), PAD_X + INNER_W - 108, pm.y + 26);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(PAD_X + INNER_W - 60, pm.y + 21, 12, 3);
    ctx.fillStyle = '#475569';
    ctx.fillText('NW', PAD_X + INNER_W - 44, pm.y + 26);

    const plotX = PAD_X + 22;
    const plotY = pm.y + 46;
    const plotW = INNER_W - 44;
    const plotH = 120;
    const pts = recap.chartPoints;
    const maxFlow = Math.max(1, ...pts.map((p) => Math.max(p.income, p.expense)));
    const nwVals = pts.map((p) => p.netWorth);
    const minNw = Math.min(...nwVals);
    const maxNw = Math.max(...nwVals);
    const nwSpan = Math.max(1, maxNw - minNw);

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
    const barW = Math.min(18, Math.max(7, colW * 0.28));

    pts.forEach((p, idx) => {
      const cx = plotX + idx * colW + colW / 2;
      const inH = Math.max(2, (p.income / maxFlow) * (plotH - 12));
      const exH = Math.max(2, (p.expense / maxFlow) * (plotH - 12));

      roundRectPath(ctx, cx - barW - 2, plotY + plotH - inH, barW, inH, 3);
      ctx.fillStyle = '#10b981';
      ctx.fill();

      roundRectPath(ctx, cx + 2, plotY + plotH - exH, barW, exH, 3);
      ctx.fillStyle = '#fb7185';
      ctx.fill();

      ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, cx, plotY + plotH + 18);
    });

    if (pts.length > 1 && maxNw > 0) {
      ctx.save();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const cx = plotX + idx * colW + colW / 2;
        const norm = nwSpan > 1 ? (p.netWorth - minNw) / nwSpan : 0.5;
        const cy = plotY + plotH - 16 - norm * (plotH - 36);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      pts.forEach((p, idx) => {
        const cx = plotX + idx * colW + colW / 2;
        const norm = nwSpan > 1 ? (p.netWorth - minNw) / nwSpan : 0.5;
        const cy = plotY + plotH - 16 - norm * (plotH - 36);
        ctx.beginPath();
        ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      ctx.restore();
    }

    pm.y += chartCardH + 12;

    // Numeric Breakdown Table for Chart Points (so exact numbers per week/month are never hidden)
    const drawChartTableHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(isYearly ? t('Bulan', 'Month') : t('Periode', 'Period'), PAD_X + 12, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Pemasukan', 'Income'), PAD_X + 240, pm.y + 16);
      c.fillText(t('Pengeluaran', 'Spending'), PAD_X + 395, pm.y + 16);
      c.fillText(t('Selisih Bersih', 'Net'), PAD_X + 550, pm.y + 16);
      c.fillText(t('Kekayaan Bersih', 'Net Worth'), PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(26 + 22);
    drawChartTableHeader();

    pts.forEach((pt, idx) => {
      pm.ensureSpace(22, drawChartTableHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 21);
      }
      const net = pt.income - pt.expense;
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      c.fillText(pt.label, PAD_X + 12, pm.y + 14);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#059669';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(pt.income)}`), PAD_X + 240, pm.y + 14);

      c.fillStyle = '#e11d48';
      c.fillText(mask(`Rp ${formatNumberID(pt.expense)}`), PAD_X + 395, pm.y + 14);

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = net >= 0 ? '#059669' : '#e11d48';
      c.fillText(mask(`${net >= 0 ? '+' : '-'}Rp ${formatNumberID(Math.abs(net))}`), PAD_X + 550, pm.y + 14);

      c.fillStyle = '#0284c7';
      c.fillText(mask(`Rp ${formatNumberID(pt.netWorth)}`), PAD_X + INNER_W - 12, pm.y + 14);
      pm.y += 21;
    });
    pm.y += 16;
  }

  // =========================================================================
  // 4. ALL SPENDING CATEGORIES BREAKDOWN
  // =========================================================================
  {
    const allCats = recap.allCategories.length > 0 ? recap.allCategories : recap.topCategories;
    drawSectionHeading(
      t('Distribusi Semua Kategori Pengeluaran', 'Complete Spending Category Breakdown'),
      `${allCats.length} ${t('kategori', 'categories')}`
    );

    if (allCats.length > 0) {
      pm.ensureSpace(26);
      const ctx = pm.ctx;
      roundRectPath(ctx, PAD_X, pm.y, INNER_W, 14, 7);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      ctx.save();
      roundRectPath(ctx, PAD_X, pm.y, INNER_W, 14, 7);
      ctx.clip();
      let curX = PAD_X;
      allCats.forEach((cat) => {
        const sliceW = Math.max(3, (cat.pct / 100) * INNER_W);
        ctx.fillStyle = cat.color;
        ctx.fillRect(curX, pm.y, sliceW, 14);
        curX += sliceW;
      });
      ctx.restore();
      pm.y += 24;

      allCats.forEach((cat) => {
        pm.ensureSpace(28);
        const c = pm.ctx;
        c.beginPath();
        c.arc(PAD_X + 8, pm.y + 9, 4.5, 0, Math.PI * 2);
        c.fillStyle = cat.color;
        c.fill();

        c.font = '700 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle = '#0f172a';
        c.textAlign = 'left';
        drawEllipsisText(c, cat.category, PAD_X + 20, pm.y + 13, 280);

        c.font = '800 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle = '#334155';
        c.textAlign = 'right';
        c.fillText(
          `${mask(`Rp ${formatNumberID(cat.amount)}`)} · ${cat.pct}%`,
          PAD_X + INNER_W,
          pm.y + 13
        );

        roundRectPath(c, PAD_X + 20, pm.y + 18, INNER_W - 20, 5, 2.5);
        c.fillStyle = '#f1f5f9';
        c.fill();
        if (cat.pct > 0) {
          roundRectPath(
            c,
            PAD_X + 20,
            pm.y + 18,
            Math.max(5, ((INNER_W - 20) * cat.pct) / 100),
            5,
            2.5
          );
          c.fillStyle = cat.color;
          c.fill();
        }
        pm.y += 28;
      });
      pm.y += 10;
    } else {
      pm.ensureSpace(26);
      pm.ctx.font = '600 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
      pm.ctx.fillStyle = '#64748b';
      pm.ctx.textAlign = 'left';
      pm.ctx.fillText(
        t('Belum ada pengeluaran tercatat pada periode ini.', 'No spending recorded in this period.'),
        PAD_X,
        pm.y + 14
      );
      pm.y += 26;
    }
  }

  // =========================================================================
  // 5. FINANCIAL MILESTONES & ALL ACHIEVEMENTS
  // =========================================================================
  {
    drawSectionHeading(
      t('Pencapaian & Tonggak Keuangan', 'Financial Milestones & Achievements')
    );

    const milestones = [
      {
        title: t('Kekayaan Bersih', 'Net Worth Growth'),
        value: mask(
          `${recap.netWorthDelta >= 0 ? '+' : '-'}${formatCompactID(Math.abs(recap.netWorthDelta))}`
        ),
        sub: `${recap.netWorthDeltaPct >= 0 ? '+' : ''}${recap.netWorthDeltaPct}% · ${t('Akhir', 'End')}: ${mask(formatCompactID(recap.endNetWorth))}`,
        accent: '#0284c7',
        bg: '#f0f9ff',
      },
      {
        title: t('Kantung & Goals', 'Pockets & Goals'),
        value: `${recap.goalsPct}% ${t('Tercapai', 'Funded')}`,
        sub: `${mask(formatCompactID(recap.goalsSavedTotal))} / ${mask(formatCompactID(recap.goalsTargetTotal))}`,
        accent: '#059669',
        bg: '#ecfdf5',
      },
      {
        title: t('Tagihan Rutin', 'Recurring Bills'),
        value: `${recap.billsPaidCount} / ${recap.billsTotalCount} ${t('Lunas', 'Paid')}`,
        sub: t('Komitmen pembayaran tagihan', 'Recurring bill commitment'),
        accent: '#d97706',
        bg: '#fffbeb',
      },
      {
        title: t('Cicilan & Utang', 'Installments & Debt'),
        value: `${recap.installmentsPaidMonthsTotal}/${Math.max(1, recap.installmentsTenorMonthsTotal)} ${t('Bln', 'Mos')}`,
        sub: `${t('Terbayar', 'Paid')}: ${mask(formatCompactID(recap.debtPaidTotal))}`,
        accent: '#7c3aed',
        bg: '#f5f3ff',
      },
    ];

    const mGap = 10;
    const mW = (INNER_W - mGap) / 2;
    const mH = 66;
    pm.ensureSpace(mH * 2 + mGap + 12);
    const ctx = pm.ctx;
    milestones.forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const mx = PAD_X + col * (mW + mGap);
      const my = pm.y + row * (mH + mGap);
      roundRectPath(ctx, mx, my, mW, mH, 14);
      ctx.fillStyle = m.bg;
      ctx.fill();

      ctx.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'left';
      ctx.fillText(m.title, mx + 14, my + 20);

      ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = m.accent;
      drawEllipsisText(ctx, m.value, mx + 14, my + 41, mW - 28);

      ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      drawEllipsisText(ctx, m.sub, mx + 14, my + 56, mW - 28);
    });
    pm.y += mH * 2 + mGap + 12;

    for (const ach of recap.achievements) {
      const title = lang === 'en' ? ach.titleEn : ach.titleId;
      const detail = lang === 'en' ? ach.detailEn : ach.detailId;
      pm.ctx.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      const detailLines = wrapLines(pm.ctx, detail, INNER_W - 160, 3);
      const boxH = 26 + Math.max(1, detailLines.length) * 14;
      pm.ensureSpace(boxH + 6);
      const c = pm.ctx;

      roundRectPath(c, PAD_X, pm.y, INNER_W, boxH, 10);
      c.fillStyle = '#f8fafc';
      c.fill();
      c.strokeStyle = '#e2e8f0';
      c.lineWidth = 1;
      c.stroke();

      c.font = '800 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      c.fillText(title, PAD_X + 12, pm.y + 18);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      detailLines.forEach((ln, lIdx) => {
        c.fillText(ln, PAD_X + 12, pm.y + 34 + lIdx * 14);
      });

      c.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#059669';
      c.textAlign = 'right';
      c.fillText(hideAmounts ? '••••' : ach.metricText, PAD_X + INNER_W - 12, pm.y + 22);

      pm.y += boxH + 6;
    }
    pm.y += 10;
  }

  // =========================================================================
  // 6. BUDGET ALLOCATIONS (ALL BUDGET CATEGORIES)
  // =========================================================================
  if (state.budgets.length > 0) {
    drawSectionHeading(
      t('Alokasi Anggaran per Kategori', 'Category Budget Allocations'),
      `${state.budgets.length} ${t('kategori', 'categories')}`
    );

    const drawBudgetHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Kategori', 'Category'), PAD_X + 12, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Terpakai Periode', 'Period Spent'), PAD_X + 390, pm.y + 16);
      c.fillText(t('Batas Bulanan', 'Monthly Limit'), PAD_X + 545, pm.y + 16);
      c.fillText('Rollover', PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawBudgetHeader();

    state.budgets.forEach((b, idx) => {
      pm.ensureSpace(22, drawBudgetHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 21);
      }
      const catSpent =
        recap.allCategories.find((ac) => ac.category === b.category)?.amount ?? b.spent;

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, b.category, PAD_X + 12, pm.y + 14, 210);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#334155';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(catSpent)}`), PAD_X + 390, pm.y + 14);
      c.fillText(mask(`Rp ${formatNumberID(b.monthlyLimit)}`), PAD_X + 545, pm.y + 14);
      c.fillStyle = b.rollOver ? '#059669' : '#64748b';
      c.fillText(b.rollOver ? t('Aktif', 'On') : t('Nonaktif', 'Off'), PAD_X + INNER_W - 12, pm.y + 14);
      pm.y += 21;
    });
    pm.y += 14;
  }

  // =========================================================================
  // 7. WALLETS, CARDS & PAYLATER ACCOUNTS
  // =========================================================================
  if (state.cards.length > 0) {
    drawSectionHeading(
      t('Dompet, Rekening & PayLater', 'Wallets, Cards & PayLater'),
      `${state.cards.length} ${t('akun', 'accounts')}`
    );

    const drawCardHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Nama Akun / Kartu', 'Account / Card'), PAD_X + 12, pm.y + 16);
      c.fillText(t('Bank / Jenis', 'Bank / Type'), PAD_X + 240, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Saldo / Sisa Limit', 'Balance / Limit'), PAD_X + 530, pm.y + 16);
      c.fillText(t('Terpakai Bln Ini', 'Used This Mo'), PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawCardHeader();

    state.cards.forEach((card, idx) => {
      pm.ensureSpace(24, drawCardHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      const typeStr =
        card.type === 'paylater'
          ? 'PayLater'
          : card.type === 'debit'
          ? 'Debit'
          : t('Tunai/Lain', 'Cash/Other');

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, card.name, PAD_X + 12, pm.y + 15, 220);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      drawEllipsisText(c, `${card.bank} · ${typeStr}`, PAD_X + 240, pm.y + 15, 160);

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0284c7';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(card.balance)}`), PAD_X + 530, pm.y + 15);

      c.fillStyle = card.type === 'paylater' ? '#e11d48' : '#334155';
      c.fillText(mask(`Rp ${formatNumberID(card.usedThisMonth)}`), PAD_X + INNER_W - 12, pm.y + 15);
      pm.y += 22;
    });
    pm.y += 14;
  }

  // =========================================================================
  // 8. POCKETS & GOALS
  // =========================================================================
  if (state.goals.length > 0) {
    drawSectionHeading(
      t('Kantung & Target Dana', 'Pockets & Savings Goals'),
      `${state.goals.length} ${t('target', 'goals')}`
    );

    const drawGoalHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Nama Kantung / Target', 'Pocket / Goal Name'), PAD_X + 12, pm.y + 16);
      c.fillText(t('Target Waktu', 'Target Date'), PAD_X + 255, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Terkumpul', 'Saved'), PAD_X + 495, pm.y + 16);
      c.fillText(t('Target Dana', 'Target'), PAD_X + 635, pm.y + 16);
      c.fillText('%', PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawGoalHeader();

    state.goals.forEach((g, idx) => {
      pm.ensureSpace(24, drawGoalHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, g.name, PAD_X + 12, pm.y + 15, 235);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#64748b';
      drawEllipsisText(c, g.targetDateLabel || '-', PAD_X + 255, pm.y + 15, 115);

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#059669';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(g.savedAmount)}`), PAD_X + 495, pm.y + 15);

      c.fillStyle = '#334155';
      c.fillText(mask(`Rp ${formatNumberID(g.targetAmount)}`), PAD_X + 635, pm.y + 15);

      c.fillStyle = '#0284c7';
      c.fillText(`${pct}%`, PAD_X + INNER_W - 12, pm.y + 15);
      pm.y += 22;
    });
    pm.y += 14;
  }

  // =========================================================================
  // 9. RECURRING BILLS
  // =========================================================================
  if (state.bills.length > 0) {
    drawSectionHeading(
      t('Daftar Tagihan Rutin', 'Recurring Bills'),
      `${recap.billsPaidCount}/${recap.billsTotalCount} ${t('lunas', 'paid')}`
    );

    const drawBillHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Tagihan', 'Bill'), PAD_X + 12, pm.y + 16);
      c.fillText(t('Jatuh Tempo & Sumber', 'Due & Source'), PAD_X + 245, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Nominal', 'Amount'), PAD_X + 585, pm.y + 16);
      c.fillText('Status', PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawBillHeader();

    state.bills.forEach((b, idx) => {
      pm.ensureSpace(24, drawBillHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, `${b.name} (${b.category})`, PAD_X + 12, pm.y + 15, 225);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#64748b';
      drawEllipsisText(
        c,
        `${t('Tgl', 'Day')} ${b.dueDay} · ${b.frequency === 'yearly' ? t('Tahunan', 'Yearly') : t('Bulanan', 'Monthly')} · ${b.cardName || b.platform}`,
        PAD_X + 245,
        pm.y + 15,
        220
      );

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(b.amount)}`), PAD_X + 585, pm.y + 15);

      c.fillStyle = b.isPaid ? '#059669' : '#d97706';
      c.fillText(b.isPaid ? t('Lunas', 'Paid') : t('Belum', 'Unpaid'), PAD_X + INNER_W - 12, pm.y + 15);
      pm.y += 22;
    });
    pm.y += 14;
  }

  // =========================================================================
  // 10. INSTALLMENTS & DEBTS / RECEIVABLES
  // =========================================================================
  const installments = state.installments || [];
  const debtReceivables = state.debtReceivables || [];
  const debts = state.debts || [];
  if (installments.length > 0 || debtReceivables.length > 0 || debts.length > 0) {
    drawSectionHeading(
      t('Cicilan PayLater, Utang & Piutang', 'Installments, Debts & Receivables')
    );

    const drawDebtHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Keterangan / Pihak', 'Title / Entity'), PAD_X + 12, pm.y + 16);
      c.fillText(t('Jenis & Progres', 'Type & Progress'), PAD_X + 275, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Total Awal', 'Total'), PAD_X + 555, pm.y + 16);
      c.fillText(t('Sisa Tagihan', 'Remaining'), PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawDebtHeader();

    let rowIdx = 0;
    installments.forEach((inst) => {
      pm.ensureSpace(24, drawDebtHeader);
      const c = pm.ctx;
      if (rowIdx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      const rem = Math.max(0, inst.tenorMonths - inst.paidMonths) * inst.monthlyAmount;
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, `${inst.title} (${inst.provider})`, PAD_X + 12, pm.y + 15, 255);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#64748b';
      c.fillText(
        `${t('Cicilan', 'Installment')} ${inst.paidMonths}/${inst.tenorMonths} ${t('bln', 'mo')}`,
        PAD_X + 275,
        pm.y + 15
      );

      c.textAlign = 'right';
      c.fillStyle = '#334155';
      c.fillText(mask(`Rp ${formatNumberID(inst.totalAmount)}`), PAD_X + 555, pm.y + 15);
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = rem === 0 ? '#059669' : '#e11d48';
      c.fillText(mask(`Rp ${formatNumberID(rem)}`), PAD_X + INNER_W - 12, pm.y + 15);
      pm.y += 22;
      rowIdx++;
    });

    debtReceivables.forEach((dr) => {
      pm.ensureSpace(24, drawDebtHeader);
      const c = pm.ctx;
      if (rowIdx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      const rem = Math.max(0, dr.totalAmount - dr.paidAmount);
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, `${dr.personOrEntity} — ${dr.title}`, PAD_X + 12, pm.y + 15, 255);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = dr.kind === 'receivable' ? '#059669' : '#e11d48';
      c.fillText(
        dr.kind === 'receivable' ? t('Piutang', 'Receivable') : t('Utang', 'Debt'),
        PAD_X + 275,
        pm.y + 15
      );

      c.textAlign = 'right';
      c.fillStyle = '#334155';
      c.fillText(mask(`Rp ${formatNumberID(dr.totalAmount)}`), PAD_X + 555, pm.y + 15);
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = dr.status === 'settled' ? '#059669' : '#0f172a';
      c.fillText(
        dr.status === 'settled' ? t('Lunas', 'Settled') : mask(`Rp ${formatNumberID(rem)}`),
        PAD_X + INNER_W - 12,
        pm.y + 15
      );
      pm.y += 22;
      rowIdx++;
    });

    debts.forEach((d) => {
      pm.ensureSpace(24, drawDebtHeader);
      const c = pm.ctx;
      if (rowIdx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, d.lender ? `${d.name} (${d.lender})` : d.name, PAD_X + 12, pm.y + 15, 255);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#64748b';
      c.fillText(
        `${t('Cicilan/Bln', 'Monthly')}: ${mask(`Rp ${formatNumberID(d.monthlyPayment)}`)}`,
        PAD_X + 275,
        pm.y + 15
      );

      c.textAlign = 'right';
      c.fillStyle = '#334155';
      c.fillText(mask(`Rp ${formatNumberID(d.remainingAmount)}`), PAD_X + 555, pm.y + 15);
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#e11d48';
      c.fillText(mask(`Rp ${formatNumberID(d.remainingAmount)}`), PAD_X + INNER_W - 12, pm.y + 15);
      pm.y += 22;
      rowIdx++;
    });

    pm.y += 14;
  }

  // =========================================================================
  // 11. ASSETS & PORTFOLIO HOLDINGS
  // =========================================================================
  if (state.assets.length > 0) {
    drawSectionHeading(
      t('Daftar Aset & Portofolio', 'Assets & Portfolio Holdings'),
      `${state.assets.length} ${t('aset', 'assets')}`
    );

    const drawAssetHeader = () => {
      const c = pm.ctx;
      roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
      c.fillStyle = '#f1f5f9';
      c.fill();
      c.font = '800 10px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#475569';
      c.textAlign = 'left';
      c.fillText(t('Nama Aset', 'Asset Name'), PAD_X + 12, pm.y + 16);
      c.fillText(t('Kelompok & Unit', 'Group & Units'), PAD_X + 260, pm.y + 16);
      c.textAlign = 'right';
      c.fillText(t('Valuasi (IDR)', 'Valuation (IDR)'), PAD_X + 555, pm.y + 16);
      c.fillText(t('Imbal Hasil', 'Gain / Loss'), PAD_X + INNER_W - 12, pm.y + 16);
      pm.y += 26;
    };

    pm.ensureSpace(50);
    drawAssetHeader();

    state.assets.forEach((a, idx) => {
      pm.ensureSpace(24, drawAssetHeader);
      const c = pm.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(PAD_X, pm.y, INNER_W, 22);
      }
      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'left';
      drawEllipsisText(c, a.name, PAD_X + 12, pm.y + 15, 240);

      c.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#64748b';
      drawEllipsisText(
        c,
        `${a.group.toUpperCase()} · ${formatNumberID(a.nativeAmount)} ${a.currencyCode}`,
        PAD_X + 260,
        pm.y + 15,
        165
      );

      c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      c.fillStyle = '#0f172a';
      c.textAlign = 'right';
      c.fillText(mask(`Rp ${formatNumberID(a.valueIdr)}`), PAD_X + 555, pm.y + 15);

      if (a.investedIdr !== undefined && a.investedIdr > 0) {
        const gain = a.valueIdr - a.investedIdr;
        c.fillStyle = gain >= 0 ? '#059669' : '#e11d48';
        c.fillText(
          mask(`${gain >= 0 ? '+' : '-'}Rp ${formatNumberID(Math.abs(gain))}`),
          PAD_X + INNER_W - 12,
          pm.y + 15
        );
      } else {
        c.fillStyle = '#64748b';
        c.fillText('-', PAD_X + INNER_W - 12, pm.y + 15);
      }
      pm.y += 22;
    });
    pm.y += 14;
  }

  // =========================================================================
  // 12. COMPLETE TRANSACTIONS LOG FOR THE SELECTED PERIOD
  // =========================================================================
  {
    const periodTxs = state.transactions
      .filter((item) => item.dateISO?.startsWith(recap.periodKey))
      .sort((a, b) => (b.dateISO || '').localeCompare(a.dateISO || ''));

    drawSectionHeading(
      t('Daftar Lengkap Transaksi Periode Ini', 'Complete Period Transactions'),
      `${periodTxs.length} ${t('transaksi tercatat', 'transactions')}`
    );

    if (periodTxs.length > 0) {
      const drawTxHeader = () => {
        const c = pm.ctx;
        roundRectPath(c, PAD_X, pm.y, INNER_W, 24, 6);
        c.fillStyle = '#0f172a';
        c.fill();
        c.font = '800 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle = '#ffffff';
        c.textAlign = 'left';
        c.fillText(t('Tanggal', 'Date'), PAD_X + 10, pm.y + 16);
        c.fillText(t('Transaksi & Catatan', 'Transaction & Notes'), PAD_X + 95, pm.y + 16);
        c.fillText(t('Kategori', 'Category'), PAD_X + 350, pm.y + 16);
        c.fillText(t('Kartu / Akun', 'Card / Account'), PAD_X + 468, pm.y + 16);
        c.textAlign = 'right';
        c.fillText(t('Nominal', 'Amount'), PAD_X + INNER_W - 10, pm.y + 16);
        pm.y += 26;
      };

      pm.ensureSpace(50);
      drawTxHeader();

      periodTxs.forEach((item, idx) => {
        pm.ctx.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
        const titleLines = wrapLines(pm.ctx, item.title, 245, 2);
        const noteText = item.notes ? `${item.notes}` : '';
        pm.ctx.font = '500 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
        const noteLines = noteText ? wrapLines(pm.ctx, noteText, 245, 2) : [];
        const rowH = Math.max(24, 10 + titleLines.length * 13 + noteLines.length * 12);

        pm.ensureSpace(rowH + 2, drawTxHeader);
        const c = pm.ctx;
        if (idx % 2 === 1) {
          c.fillStyle = '#f8fafc';
          c.fillRect(PAD_X, pm.y, INNER_W, rowH);
        }

        c.font = '600 9.5px "JetBrains Mono", monospace';
        c.fillStyle = '#64748b';
        c.textAlign = 'left';
        c.fillText(item.dateISO || '-', PAD_X + 10, pm.y + 15);

        c.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle = '#0f172a';
        titleLines.forEach((ln, lIdx) => {
          c.fillText(ln, PAD_X + 95, pm.y + 15 + lIdx * 13);
        });
        if (noteLines.length > 0) {
          c.font = '500 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
          c.fillStyle = '#64748b';
          noteLines.forEach((ln, lIdx) => {
            c.fillText(ln, PAD_X + 95, pm.y + 15 + titleLines.length * 13 + lIdx * 12);
          });
        }

        c.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle = '#334155';
        drawEllipsisText(
          c,
          item.subcategory ? `${item.category} · ${item.subcategory}` : item.category,
          PAD_X + 350,
          pm.y + 15,
          112
        );

        c.fillStyle = '#64748b';
        drawEllipsisText(c, item.cardName || '-', PAD_X + 468, pm.y + 15, 118);

        const sign = item.type === 'income' ? '+' : item.type === 'expense' ? '-' : '';
        c.font = '800 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
        c.fillStyle =
          item.type === 'income' ? '#059669' : item.type === 'transfer' ? '#0284c7' : '#e11d48';
        c.textAlign = 'right';
        c.fillText(mask(`${sign}Rp ${formatNumberID(item.amount)}`), PAD_X + INNER_W - 10, pm.y + 15);

        c.strokeStyle = '#f1f5f9';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(PAD_X, pm.y + rowH);
        c.lineTo(PAD_X + INNER_W, pm.y + rowH);
        c.stroke();

        pm.y += rowH;
      });
    } else {
      pm.ensureSpace(28);
      pm.ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      pm.ctx.fillStyle = '#64748b';
      pm.ctx.textAlign = 'left';
      pm.ctx.fillText(
        t(
          'Tidak ada log transaksi individual pada periode ini (angka dihitung dari riwayat anggaran).',
          'No individual transaction entries for this period (totals derived from budget history).'
        ),
        PAD_X,
        pm.y + 14
      );
      pm.y += 28;
    }
  }

  // =========================================================================
  // 13. STAMP FOOTERS WITH PAGE NUMBERS ON EVERY PAGE & BUILD PDF
  // =========================================================================
  const totalPages = pm.pages.length;
  const printedISO = formatFullDateID(new Date().toISOString().slice(0, 10));
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const previewPages: string[] = [];

  pm.pages.forEach((p, idx) => {
    const c = p.ctx;
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(PAD_X, PAGE_H - 36);
    c.lineTo(PAD_X + INNER_W, PAGE_H - 36);
    c.stroke();

    c.font = '600 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
    c.fillStyle = '#94a3b8';
    c.textAlign = 'left';
    c.fillText(
      `FinLog · ${workspaceName} · ${periodTitle} · ${printedISO}`,
      PAD_X,
      PAGE_H - 18
    );

    c.font = '700 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
    c.fillStyle = '#64748b';
    c.textAlign = 'right';
    c.fillText(
      t(`Halaman ${idx + 1} dari ${totalPages}`, `Page ${idx + 1} of ${totalPages}`),
      PAD_X + INNER_W,
      PAGE_H - 18
    );

    const pageImg = p.canvas.toDataURL('image/jpeg', 0.92);
    previewPages.push(pageImg);

    if (idx > 0) doc.addPage('a4', 'portrait');
    doc.addImage(pageImg, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const blob = doc.output('blob');
  const dataUrl = doc.output('datauristring');
  const filename = `finlog-rekap-${recap.kind}-${sanitizeFilename(recap.periodKey)}.pdf`;
  const title = t(`Laporan PDF ${recap.periodLabelId}`, `${recap.periodLabelEn} PDF Report`);

  return {
    blob,
    dataUrl,
    filename,
    title,
    pageCount: totalPages,
    previewPages,
  };
}

export function triggerPdfDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function sharePdfFile(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded'> {
  try {
    const file = new File([blob], filename, { type: 'application/pdf' });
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
  triggerPdfDownload(blob, filename);
  return 'downloaded';
}
