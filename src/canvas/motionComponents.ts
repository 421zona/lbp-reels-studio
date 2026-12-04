import {
  AspectRatioId,
  BRAND_COLORS,
  MotionComponentId,
  ResolvedBrandTheme,
  resolveBrandTheme,
  ScriptBlock,
  StudioScript,
  TimelineSegment,
  VIDEO_SPEC,
} from '../types/studio';

let activeTheme: ResolvedBrandTheme = resolveBrandTheme();

function rgbaHex(hex: string, alpha: number): string {
  const clean = (hex || '#c9a84c').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(201, 168, 76, ${alpha.toFixed(3)})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha.toFixed(3)})`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(x: number): number {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 4);
}

function easeInOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function springEase(x: number): number {
  const t = clamp(x, 0, 1);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-6.8 * t) * Math.cos(10.8 * t);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const radius = Math.max(0, Math.min(r, safeW / 2, safeH / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + safeW - radius, y);
  ctx.quadraticCurveTo(x + safeW, y, x + safeW, y + radius);
  ctx.lineTo(x + safeW, y + safeH - radius);
  ctx.quadraticCurveTo(x + safeW, y + safeH, x + safeW - radius, y + safeH);
  ctx.lineTo(x + radius, y + safeH);
  ctx.quadraticCurveTo(x, y + safeH, x, y + safeH - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawThemedCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  defaultRadius: number,
  fill: string,
  stroke?: string,
  lineWidth = 3.5,
  isDarkSurface = false
): void {
  const isEarth = activeTheme.id === 'organic_earth';
  const isBrutal = activeTheme.id === 'neo_brutalism';

  if (isEarth || isBrutal) {
    const r = activeTheme.cardRadius ?? defaultRadius;
    if (isBrutal && activeTheme.cardHardShadowOffset && activeTheme.cardHardShadowColor) {
      const off = activeTheme.cardHardShadowOffset;
      roundedRectPath(ctx, x + off, y + off, w, h, r);
      ctx.fillStyle = activeTheme.cardHardShadowColor;
      ctx.fill();
    }
    roundedRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = isDarkSurface ? fill : activeTheme.cardBg;
    ctx.fill();
    if (isBrutal && activeTheme.cardBorderWidth && activeTheme.cardBorderColor) {
      ctx.strokeStyle = activeTheme.cardBorderColor;
      ctx.lineWidth = activeTheme.cardBorderWidth;
      ctx.stroke();
    } else if (stroke) {
      ctx.strokeStyle = isEarth ? activeTheme.accent : stroke;
      ctx.lineWidth = isEarth ? 2.5 : lineWidth;
      ctx.stroke();
    }
    return;
  }

  roundedRectPath(ctx, x, y, w, h, defaultRadius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word);
        current = '';
      }
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const joined = lines.join(' ');
    if (joined.length < normalized.length) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1).trimEnd();
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }

  return lines;
}

/**
 * Kinetic staggered lines with continuous anti-diam gold stabilo highlight sweep (#c9a84c).
 */
function drawKineticLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  localT: number,
  options?: {
    textColor?: string;
    stabiloLineIndex?: number;
    stabiloStartSec?: number;
    stabiloColor?: string;
  }
): number {
  const textColor = options?.textColor ?? activeTheme.ink;
  const stabiloIdx = options?.stabiloLineIndex ?? -1;
  const stabiloStart = options?.stabiloStartSec ?? 0.24;
  const defaultStabilo = rgbaHex(activeTheme.accent, 0.32);
  const stabiloColor = options?.stabiloColor ?? defaultStabilo;

  let y = startY;
  lines.forEach((line, idx) => {
    const lineT = clamp((localT - idx * 0.075) / 0.36, 0, 1);
    const sp = springEase(lineT);
    const offsetY = (1 - sp) * 20;
    const alpha = clamp(lineT * 1.5, 0, 1);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.globalAlpha = alpha;

    if (idx === stabiloIdx) {
      const sweep = easeOutQuart((localT - stabiloStart) / 0.44);
      if (sweep > 0.01) {
        const lineW = ctx.measureText(line).width;
        const padX = 9;
        // Subtle breathing shimmer so even long holds remain visually alive (<1.2s anti-static)
        const shimmer = 0.28 + 0.07 * Math.sin(localT * 3.4);
        roundedRectPath(
          ctx,
          x - padX,
          y + offsetY + lineHeight * 0.14,
          (lineW + padX * 2) * sweep,
          Math.round(lineHeight * 0.72),
          6
        );
        ctx.fillStyle =
          stabiloColor === defaultStabilo
            ? rgbaHex(activeTheme.accent, shimmer)
            : stabiloColor;
        ctx.fill();
      }
    }

    ctx.fillStyle = textColor;
    ctx.fillText(line, x, y + offsetY);
    ctx.restore();
    y += lineHeight;
  });

  return y;
}

/**
 * Tilted Cut-Out Strip Badge (-2 deg to +2 deg) with spring pop & gentle micro-sway.
 */
function drawTiltedCutoutBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  localT: number,
  angleDeg: number,
  accent: 'gold' | 'emerald' | 'crimson' | 'navy' = 'gold'
): void {
  const sp = springEase(clamp(localT / 0.36, 0, 1));
  const text = label.toUpperCase();

  ctx.save();
  ctx.font = '700 20px "JetBrains Mono", monospace';
  const w = ctx.measureText(text).width + 38;
  const h = 42;
  const microSway = Math.sin(localT * 2.6 + angleDeg) * 0.35;

  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(((angleDeg + microSway) * Math.PI) / 180);
  const scale = 0.85 + 0.15 * sp;
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(localT * 3.8, 0, 1);

  // Offset editorial paper slip shadow
  roundedRectPath(ctx, -w / 2 + 4, -h / 2 + 4, w, h, 6);
  ctx.fillStyle = 'rgba(10, 15, 30, 0.15)';
  ctx.fill();

  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 6);
  ctx.fillStyle =
    accent === 'gold'
      ? activeTheme.accent
      : accent === 'emerald'
      ? activeTheme.emerald
      : accent === 'crimson'
      ? activeTheme.crimson
      : activeTheme.darkBg;
  ctx.fill();

  ctx.fillStyle = accent === 'gold' ? activeTheme.accentTextOnAccent : BRAND_COLORS.white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

/**
 * Tilted Stamp Slam (-7 deg, scale 1.6 -> 1.0) with crisp double editorial frame.
 */
function drawStampSlam(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  slamT: number,
  color: string = BRAND_COLORS.crimson
): void {
  if (slamT <= 0) return;
  const sp = springEase(clamp(slamT / 0.3, 0, 1));
  const scale = 1.6 - 0.6 * sp; // Exact 1.6 -> 1.0 slam spec
  const alpha = clamp(slamT * 6, 0, 0.96);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-7 * Math.PI) / 180); // Strictly -7 deg stamp
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.font = '700 24px "JetBrains Mono", monospace';
  const tw = ctx.measureText(label).width;
  const w = tw + 46;
  const h = 58;

  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = 'rgba(244, 241, 234, 0.94)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  roundedRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 5);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

/**
 * Pure geometric vector pointer (100% Zero Living Creatures — crisp minimal polygon cursor).
 */
function drawGeometricPointer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  clickScale = 1
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(clickScale, clickScale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 34);
  ctx.lineTo(9, 25);
  ctx.lineTo(16, 39);
  ctx.lineTo(22, 36);
  ctx.lineTo(15, 22);
  ctx.lineTo(26, 22);
  ctx.closePath();

  ctx.fillStyle = BRAND_COLORS.navy;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.white;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** Extracts a leading numeric metric from text (e.g., "96%", "3.4X", "15 menit", "Rp 500rb") */
function extractMetricFromText(primary: string, secondary?: string): {
  raw: string;
  targetNum: number;
  prefix: string;
  suffix: string;
  decimals: number;
  label: string;
} {
  const combined = `${primary} ${secondary || ''}`;
  const pct = combined.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pct) {
    const val = parseFloat(pct[1].replace(',', '.'));
    return {
      raw: `${pct[1]}%`,
      targetNum: Number.isFinite(val) ? val : 96,
      prefix: '',
      suffix: '%',
      decimals: pct[1].includes('.') || pct[1].includes(',') ? 1 : 0,
      label: secondary || 'EFISIENSI HASIL',
    };
  }
  const mult = combined.match(/(\d+(?:[.,]\d+)?)\s*(x|kali)\b/i);
  if (mult) {
    const val = parseFloat(mult[1].replace(',', '.'));
    return {
      raw: `${mult[1]}X`,
      targetNum: Number.isFinite(val) ? val : 3,
      prefix: '',
      suffix: 'X',
      decimals: mult[1].includes('.') || mult[1].includes(',') ? 1 : 0,
      label: secondary || 'LEBIH CEPAT',
    };
  }
  const rp = combined.match(/rp\.?\s*(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta|k|m)?/i);
  if (rp) {
    const val = parseFloat(rp[1].replace(',', '.'));
    return {
      raw: `Rp${rp[1]}${rp[2] || ''}`,
      targetNum: Number.isFinite(val) ? val : 500,
      prefix: 'Rp ',
      suffix: rp[2] ? rp[2].toUpperCase() : '',
      decimals: 0,
      label: secondary || 'HEMAT BIAYA',
    };
  }
  const dur = combined.match(/(\d+(?:[.,]\d+)?)\s*(menit|mnt|detik|dtk|jam)/i);
  if (dur) {
    const val = parseFloat(dur[1].replace(',', '.'));
    return {
      raw: `${dur[1]} ${dur[2].toUpperCase()}`,
      targetNum: Number.isFinite(val) ? val : 15,
      prefix: '',
      suffix: ` ${dur[2].toUpperCase()}`,
      decimals: 0,
      label: secondary || 'WAKTU EKSEKUSI',
    };
  }
  return {
    raw: '96%',
    targetNum: 96,
    prefix: '',
    suffix: '%',
    decimals: 0,
    label: secondary || 'AKURASI POLA LBP',
  };
}

function splitComparisonTexts(block: ScriptBlock, script: StudioScript): [string, string] {
  if (block.kind === 'vs' && block.secondary) {
    return [block.primary, block.secondary];
  }
  if (block.primary.includes('|')) {
    const [a, b] = block.primary.split('|').map((s) => s.trim());
    return [a || block.primary, b || script.konsep];
  }
  const vsMatch = block.primary.match(/^(.+?)\s+(?:vs\.?|dibanding(?:kan)?|daripada)\s+(.+)$/i);
  if (vsMatch) {
    return [vsMatch[1].trim(), vsMatch[2].trim()];
  }
  return ['Cara lama yang kurang terarah', block.primary];
}

/**
 * Draws the subtle anti-diam active progress hairline at bottom of any component card
 * so no frame ever stays completely static for > 1.2s.
 */
function drawAliveCardHairline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  progress: number,
  color: string = BRAND_COLORS.gold
): void {
  ctx.fillStyle = 'rgba(10, 15, 30, 0.08)';
  roundedRectPath(ctx, x, y, w, 5, 3);
  ctx.fill();

  const fillW = Math.max(18, w * clamp(progress, 0.03, 1));
  ctx.fillStyle = color;
  roundedRectPath(ctx, x, y, fillW, 5, 3);
  ctx.fill();
}

/* ============================================================================
 * ARCHETYPE A — MYTH-BUSTING & HABIT CORRECTION (3 COMPONENTS)
 * ============================================================================ */

/** 1. Hero Capacity Gauge (92px hero metric + animated capacity bar + pulsing warning card) */
function renderAHeroCapacityGauge(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const metric = extractMetricFromText(block.primary, block.secondary);
  const countT = easeOutQuart(clamp(localT / 0.85, 0, 1));
  const currentVal = metric.targetNum * countT;
  const displayNum = `${metric.prefix}${
    metric.decimals > 0 ? currentVal.toFixed(1) : Math.round(currentVal)
  }${metric.suffix}`;
  const barRatio =
    metric.suffix === '%'
      ? clamp(metric.targetNum / 100, 0.15, 1)
      : clamp(0.72 + (metric.targetNum % 25) * 0.01, 0.4, 0.96);

  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 22);
  const sp = springEase(clamp(localT / 0.42, 0, 1));
  const floatY = Math.sin(localT * 2.3) * 2.5;

  ctx.save();
  ctx.translate(0, (1 - sp) * 28 + floatY);

  // Main Hero Gauge Card (active 3.5px accent border)
  drawThemedCard(ctx, sx, startY + 22, sw, cardH, 24, activeTheme.cardBg, activeTheme.accent, 3.5);

  drawTiltedCutoutBadge(ctx, 'KAPASITAS & DAMPAK', sx + 38, startY + 2, localT, -2, 'gold');

  // 92px Hero Metric Counter
  ctx.font = '700 92px "Space Grotesk", sans-serif';
  ctx.fillStyle = activeTheme.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(displayNum, sx + 42, startY + 74);

  // Metric sub-label
  const combinedCopy = `${block.primary} ${block.secondary || ''} ${metric.label}`.toLowerCase();
  const isDangerAlert = /\b(bocor|bahaya|gagal|salah|boros|rugi|fatal|lambat|awas|stop|jangan|mitos|jebakan|terbuang|risiko|over)\b/i.test(
    combinedCopy
  ) && !/\b(aman|akurat|hemat|relevan|cepat|efisien|optimal|berhasil|naik|meningkat|stabil)\b/i.test(combinedCopy);
  const statusAccent = isDangerAlert ? activeTheme.crimson : activeTheme.emerald;
  const statusLabel = isDangerAlert ? 'PERINGATAN KAPASITAS' : 'STATUS OPTIMAL · AMAN';

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = statusAccent;
  ctx.fillText(metric.label.toUpperCase().slice(0, 34), sx + 42, startY + 186);

  // Segmented Capacity Bar (20 cells)
  const barX = sx + 42;
  const barY = startY + 234;
  const barW = sw - 84;
  const cells = 20;
  const gap = 8;
  const cellW = (barW - gap * (cells - 1)) / cells;
  const filledCells = Math.round(cells * barRatio * easeOutCubic(clamp((localT - 0.12) / 0.9, 0, 1)));

  for (let i = 0; i < cells; i++) {
    const cx = barX + i * (cellW + gap);
    const active = i < filledCells;
    const cellPulse = active && i === filledCells - 1 ? 0.8 + 0.2 * Math.sin(localT * 7) : 1;
    ctx.save();
    ctx.globalAlpha = cellPulse;
    roundedRectPath(ctx, cx, barY, cellW, 34, 6);
    ctx.fillStyle = !active
      ? activeTheme.inactiveCard
      : isDangerAlert
      ? i >= 14
        ? activeTheme.crimson
        : activeTheme.accent
      : i >= 16
      ? activeTheme.accent
      : activeTheme.emerald;
    ctx.fill();
    ctx.restore();
  }

  // Status Insight Card: Emerald for positive/safe metrics, Crimson strictly for danger warnings
  const warnY = startY + 306;
  const warnH = isWide ? 195 : 270;
  const pulse = 0.5 + 0.5 * Math.sin(localT * 5.2);

  roundedRectPath(ctx, barX, warnY, barW, warnH, 18);
  ctx.fillStyle = rgbaHex(statusAccent, 0.06 + pulse * 0.04);
  ctx.fill();
  ctx.strokeStyle = rgbaHex(statusAccent, 0.36 + pulse * 0.44);
  ctx.lineWidth = 2.5 + pulse * 1.4;
  ctx.stroke();

  // Pulsing status dot (pure geometric circle)
  ctx.beginPath();
  ctx.arc(barX + 34, warnY + 36, 7 + pulse * 2.5, 0, Math.PI * 2);
  ctx.fillStyle = statusAccent;
  ctx.fill();

  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = statusAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(statusLabel, barX + 54, warnY + 26);

  ctx.font = isWide ? '700 32px "Space Grotesk", sans-serif' : '700 36px "Space Grotesk", sans-serif';
  const copyText = block.kind === 'angka' ? `${block.primary} ${block.secondary || ''}`.trim() : block.primary;
  const lines = wrapText(ctx, copyText, barW - 56, isWide ? 2 : 4);
  drawKineticLines(ctx, lines, barX + 28, warnY + 68, isWide ? 42 : 48, localT - 0.12, {
    textColor: activeTheme.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.35,
  });

  drawAliveCardHairline(ctx, barX, startY + cardH - 8, barW, prog, statusAccent);
  ctx.restore();
}

/** 2. Dim-and-Overlay Focus with Tilted Cut-Out Strip Badges (-2 deg to +2 deg) */
function renderADimOverlayBadges(
  ctx: CanvasRenderingContext2D,
  _script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number,
  hasSilenceDrop: boolean
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const dropOffset = hasSilenceDrop ? VIDEO_SPEC.heningDropSec : 0;
  const activeT = Math.max(0, localT - dropOffset);
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  // Symmetric borderless editorial backing cards (zero duplicate heading text, zero stray placeholders)
  const dimAlpha = hasSilenceDrop && localT < dropOffset ? 0.62 : 0.42;
  const frameH = isWide ? 460 : 620;
  const backY = startY + (isWide ? 42 : 66);
  ctx.save();
  ctx.globalAlpha = dimAlpha;

  roundedRectPath(ctx, sx + 28, backY - 22, sw - 56, frameH, 24);
  ctx.fillStyle = activeTheme.inactiveCard;
  ctx.fill();

  roundedRectPath(ctx, sx + 14, backY + 22, sw - 28, frameH, 24);
  ctx.fillStyle = activeTheme.inactiveCard;
  ctx.fill();
  ctx.restore();

  // During 0.35s True-Silence Drop: clean tense anticipation hairline before slam-in (no technical text)
  if (hasSilenceDrop && localT < dropOffset) {
    const dropProg = localT / dropOffset;
    const barW = sw * 0.56 * dropProg;
    roundedRectPath(ctx, sx + (sw - barW) / 2, startY + (isWide ? 240 : 340), Math.max(16, barW), 6, 3);
    ctx.fillStyle = activeTheme.accent;
    ctx.fill();
    return;
  }

  // Elevated Sharp Focus Overlay Card (centered cleanly over symmetric backing frames)
  const sp = springEase(clamp(activeT / 0.38, 0, 1));
  const cardY = startY + (isWide ? 90 : 148);
  const cardH = isWide ? 375 : 495;
  const floatY = Math.sin(activeT * 2.4) * 3;

  ctx.save();
  ctx.translate(sx + sw / 2, cardY + cardH / 2 + floatY);
  const scale = 0.9 + 0.1 * sp;
  ctx.scale(scale, scale);
  ctx.translate(-(sx + sw / 2), -(cardY + cardH / 2));

  if (activeTheme.id !== 'neo_brutalism') {
    // Hard editorial shadow
    roundedRectPath(ctx, sx + 10, cardY + 12, sw, cardH, 24);
    ctx.fillStyle = 'rgba(10, 15, 30, 0.18)';
    ctx.fill();
  }

  drawThemedCard(ctx, sx, cardY, sw, cardH, 24, activeTheme.cardBg, activeTheme.accent, 3.5);

  // Natural beginner-friendly cutout badges (never render "KLIMAKS HENING" visually)
  drawTiltedCutoutBadge(ctx, 'INTI SOLUSI', sx + 34, cardY - 22, activeT, -2, 'gold');

  ctx.font = isWide ? '700 44px "Space Grotesk", sans-serif' : '700 48px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, block.primary, sw - 84, isWide ? 3 : 5);
  drawKineticLines(ctx, lines, sx + 42, cardY + 72, isWide ? 56 : 62, activeT, {
    textColor: activeTheme.ink,
    stabiloLineIndex: Math.min(1, Math.max(0, lines.length - 1)),
    stabiloStartSec: 0.28,
  });

  // Bottom tilted strip badge (+1.6 deg)
  drawTiltedCutoutBadge(
    ctx,
    'POIN UTAMA',
    sx + sw - 235,
    cardY + cardH - 26,
    activeT - 0.24,
    1.6,
    'emerald'
  );

  drawAliveCardHairline(ctx, sx + 42, cardY + cardH - 42, sw - 290, prog, activeTheme.accent);
  ctx.restore();
}

/** 3. Core-vs-Wrong UI Strikethrough ("BUKAN INI") + Tilted Stamp Slam (-7 deg, scale 1.6 -> 1.0) */
function renderAWrongStrikethroughStamp(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number,
  hasSilenceDrop: boolean
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const dropSec = hasSilenceDrop ? VIDEO_SPEC.heningDropSec : 0.18;
  const slamT = Math.max(0, localT - dropSec);
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const wrongCardY = startY + 26;
  const wrongCardH = isWide ? 275 : 378;
  const dimFactor = easeOutCubic(clamp(slamT / 0.3, 0, 1));

  // Top Wrong-Habit Card that dims and gets crimson strikethrough
  ctx.save();
  roundedRectPath(ctx, sx, wrongCardY, sw, wrongCardH, 22);
  ctx.fillStyle = dimFactor > 0.3 ? activeTheme.inactiveCard : activeTheme.cardBg;
  ctx.fill();
  ctx.strokeStyle = rgbaHex(activeTheme.crimson, 0.25 + dimFactor * 0.55);
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pill bottom ends at startY + 48; text starts at startY + 86 (>= 38px vertical clearance > 24px min)
  drawTiltedCutoutBadge(ctx, 'JEBAKAN UMUM', sx + 36, startY + 6, localT, -1.8, 'crimson');

  ctx.save();
  ctx.globalAlpha = 1 - dimFactor * 0.46;
  ctx.font = isWide ? '700 40px "Space Grotesk", sans-serif' : '700 42px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, block.primary, sw - 84, isWide ? 3 : 4);
  lines.forEach((line, i) => {
    const ly = startY + 88 + i * 54;
    ctx.fillStyle = activeTheme.ink;
    ctx.fillText(line, sx + 42, ly);

    // Animated horizontal crimson strikethrough per line right after 0.35s drop
    const lineStrike = easeOutQuart(clamp((slamT - i * 0.06) / 0.28, 0, 1));
    if (lineStrike > 0.01) {
      const lw = ctx.measureText(line).width;
      ctx.strokeStyle = activeTheme.crimson;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 38, ly + 26);
      ctx.lineTo(sx + 38 + (lw + 12) * lineStrike, ly + 26);
      ctx.stroke();
    }
  });
  ctx.restore();

  // Tilted Stamp Slam (-7 deg, scale 1.6 -> 1.0) right on the Thud impact!
  drawStampSlam(
    ctx,
    '✕ BUKAN INI',
    sx + sw - (isWide ? 240 : 190),
    wrongCardY + wrongCardH - 46,
    slamT,
    activeTheme.crimson
  );
  ctx.restore();

  // Bottom Corrective Anchor Strip (only shows block.secondary or concise action guidance)
  const fixY = wrongCardY + wrongCardH + 34;
  const fixH = isWide ? 205 : 290;
  const fixSp = springEase(clamp((slamT - 0.14) / 0.4, 0, 1));

  ctx.save();
  ctx.globalAlpha = clamp(slamT * 3.5, 0, 1);
  ctx.translate(0, (1 - fixSp) * 26);

  roundedRectPath(ctx, sx, fixY, sw, fixH, 22);
  ctx.fillStyle = activeTheme.darkBg;
  ctx.fill();
  ctx.strokeStyle = activeTheme.accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillStyle = activeTheme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('SOLUSI PRAKTIS', sx + 40, fixY + 30);

  ctx.font = isWide ? '700 32px "Space Grotesk", sans-serif' : '700 34px "Space Grotesk", sans-serif';
  const fixMsg = block.secondary || 'Terapkan langkah terstruktur dan spesifik agar hasil langsung rapi.';
  const fixLines = wrapText(ctx, fixMsg, sw - 80, isWide ? 2 : 4);
  drawKineticLines(ctx, fixLines, sx + 40, fixY + 74, 46, Math.max(0, slamT - 0.14), {
    textColor: activeTheme.textOnDark,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.22,
    stabiloColor: rgbaHex(activeTheme.accent, 0.28),
  });

  drawAliveCardHairline(ctx, sx + 40, fixY + fixH - 22, sw - 80, prog, activeTheme.accent);
  ctx.restore();
}

/* ============================================================================
 * ARCHETYPE B — DATA, SPEED & EFFICIENCY PROOF (4 COMPONENTS)
 * ============================================================================ */

/** 4. 24-Hour Time-Block Highlight Bar (24 horizontal hour blocks spotlighting efficient window) */
function renderBTimeblock24h(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 20);
  const sp = springEase(clamp(localT / 0.4, 0, 1));

  ctx.save();
  ctx.translate(0, (1 - sp) * 24);

  drawThemedCard(ctx, sx, startY + 20, sw, cardH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 3.5);

  drawTiltedCutoutBadge(ctx, '24-HOUR TIME-BLOCK', sx + 38, startY, localT, -1.6, 'navy');

  // Header stat row
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.mutedInk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('BLOK WAKTU EFISIEN · 00:00 — 23:00', sx + 42, startY + 72);

  // 24 Horizontal Hour Blocks
  const barX = sx + 42;
  const barY = startY + 116;
  const barW = sw - 84;
  const totalHours = 24;
  const gap = isWide ? 8 : 5;
  const cellW = (barW - gap * (totalHours - 1)) / totalHours;
  const cellH = isWide ? 148 : 185;

  // Efficient focus window: hours 08..12 (5 golden/emerald blocks)
  const focusStart = 8;
  const focusEnd = 12;
  const scanPos = easeInOutCubic(clamp(localT / 1.3, 0, 1)) * 23;

  for (let h = 0; h < totalHours; h++) {
    const cx = barX + h * (cellW + gap);
    const inFocus = h >= focusStart && h <= focusEnd;
    const revealed = scanPos >= h;
    const blockSpring = inFocus && revealed ? springEase(clamp((localT - 0.35 - (h - focusStart) * 0.08) / 0.35, 0, 1)) : 0;
    const hBoost = inFocus ? blockSpring * 26 : 0;
    const pulse = inFocus ? 0.88 + 0.12 * Math.sin(localT * 4 + h * 0.6) : 1;

    ctx.save();
    ctx.globalAlpha = pulse;
    roundedRectPath(ctx, cx, barY + 26 - hBoost, cellW, cellH - 26 + hBoost, 6);
    ctx.fillStyle = inFocus && revealed
      ? h === focusEnd
        ? BRAND_COLORS.gold
        : BRAND_COLORS.emerald
      : revealed
      ? '#dcd6c8'
      : BRAND_COLORS.inactiveCard;
    ctx.fill();

    // Hour tick label every 4 hours
    if (h % 4 === 0 || h === 23) {
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillStyle = inFocus ? BRAND_COLORS.emerald : BRAND_COLORS.mutedInk;
      ctx.textAlign = 'center';
      ctx.fillText(String(h).padStart(2, '0'), cx + cellW / 2, barY + cellH + 10);
    }
    ctx.restore();
  }

  // Animated Gold Scanner Cursor Sweeping Gently Across Focus Window (Anti-Diam)
  const cursorHour =
    localT < 1.3
      ? scanPos
      : focusStart + ((Math.sin((localT - 1.3) * 2.2) + 1) * 0.5) * (focusEnd - focusStart);
  const cursorX = barX + cursorHour * (cellW + gap) + cellW / 2;
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fillRect(cursorX - 2, barY - 6, 4, cellH + 14);

  // Highlight Callout Pill
  const callY = barY + cellH + 46;
  roundedRectPath(ctx, barX, callY, barW, 56, 12);
  ctx.fillStyle = 'rgba(30, 130, 92, 0.1)';
  ctx.fill();
  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.emerald;
  ctx.textAlign = 'left';
  ctx.fillText('★ ZONA FOKUS TERKOMPRESI · HEMAT HINGGA 75% WAKTU KERJA', barX + 22, callY + 17);

  // Main Kinetic Copy
  ctx.font = isWide ? '700 36px "Space Grotesk", sans-serif' : '700 40px "Space Grotesk", sans-serif';
  const lines = wrapText(ctx, block.primary, barW, isWide ? 3 : 4);
  drawKineticLines(ctx, lines, barX, callY + 82, isWide ? 48 : 54, localT - 0.15, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.4,
  });

  drawAliveCardHairline(ctx, barX, startY + cardH - 8, barW, prog, BRAND_COLORS.emerald);
  ctx.restore();
}

/** 5. Search-to-Counter & Flip Metric (animated search bar + split-flap counter card) */
function renderBSearchCounterFlip(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const metric = extractMetricFromText(block.primary, block.secondary);
  const queryText = block.primary.slice(0, 34);
  const typedLen = Math.floor(queryText.length * easeOutCubic(clamp(localT / 0.72, 0, 1)));
  const visibleQuery = queryText.slice(0, typedLen);

  // 1. Borderless Search Bar Header Card (active gold focus border)
  roundedRectPath(ctx, sx, startY + 16, sw, 92, 18);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Pure geometric magnifying-ring glyph (zero living creatures)
  ctx.beginPath();
  ctx.arc(sx + 44, startY + 58, 13, 0, Math.PI * 2);
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + 53, startY + 67);
  ctx.lineTo(sx + 62, startY + 76);
  ctx.stroke();

  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const caret = Math.floor(localT * 3) % 2 === 0 ? '▍' : '';
  ctx.fillText(`${visibleQuery}${caret}`, sx + 80, startY + 60);

  // 2. Mechanical Flip Metric Card (Split-Flap Display)
  const flipY = startY + 132;
  const flipH = isWide ? 240 : 285;
  const flipSp = springEase(clamp((localT - 0.2) / 0.45, 0, 1));
  const countVal = metric.targetNum * easeOutQuart(clamp((localT - 0.25) / 0.82, 0, 1));
  const formattedVal = `${metric.prefix}${
    metric.decimals > 0 ? countVal.toFixed(1) : Math.round(countVal)
  }${metric.suffix}`;

  // Subtle mechanical flip squeeze mid-transition
  const flipCycle = clamp((localT - 0.25) / 0.82, 0, 1);
  const flapScaleY = flipCycle < 1 ? 0.88 + 0.12 * Math.abs(Math.cos(flipCycle * Math.PI * 4)) : 1;

  ctx.save();
  ctx.translate(sx + sw / 2, flipY + flipH / 2);
  ctx.scale(0.95 + 0.05 * flipSp, flapScaleY);
  ctx.translate(-(sx + sw / 2), -(flipY + flipH / 2));

  roundedRectPath(ctx, sx, flipY, sw, flipH, 24);
  ctx.fillStyle = BRAND_COLORS.navy;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Horizontal split-flap mechanical seam
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(sx + 18, flipY + flipH / 2 - 2, sw - 36, 4);

  // Split-flap big numeral
  ctx.font = '700 94px "Space Grotesk", sans-serif';
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(formattedVal, sx + sw / 2, flipY + flipH / 2 - 14);

  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(metric.label.toUpperCase().slice(0, 34), sx + sw / 2, flipY + flipH - 42);
  ctx.restore();

  // 3. Editorial Context Card below
  const bodyY = flipY + flipH + 28;
  const bodyH = isWide ? 172 : Math.max(300, 1235 - bodyY);
  roundedRectPath(ctx, sx, bodyY, sw, bodyH, 22);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = isWide ? '700 32px "Space Grotesk", sans-serif' : '700 38px "Space Grotesk", sans-serif';
  const lines = wrapText(ctx, block.primary, sw - 76, isWide ? 2 : 4);
  drawKineticLines(ctx, lines, sx + 38, bodyY + 34, isWide ? 44 : 50, localT - 0.3, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.42,
  });

  drawAliveCardHairline(ctx, sx + 38, bodyY + bodyH - 22, sw - 76, prog, BRAND_COLORS.gold);
}

/** 6. Circular Ring Gauge + Dual-State Meter Bar ("BOROS -> HEMAT") */
function renderBRingGaugeMeter(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const metric = extractMetricFromText(block.primary, block.secondary);
  const pctNum = metric.suffix === '%' ? clamp(metric.targetNum, 15, 99) : 86;
  const sweepProg = easeOutQuart(clamp(localT / 1.05, 0, 1));
  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 20);

  drawThemedCard(ctx, sx, startY + 20, sw, cardH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 3.5);

  drawTiltedCutoutBadge(ctx, 'RING GAUGE · EFISIENSI', sx + 38, startY, localT, -1.8, 'emerald');

  // Ring Gauge geometry
  const ringR = isWide ? 115 : 122;
  const ringCx = isWide ? sx + 195 : sx + 175;
  const ringCy = startY + (isWide ? 215 : 210);

  // Track ring
  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = BRAND_COLORS.inactiveCard;
  ctx.lineWidth = 24;
  ctx.stroke();

  // Active sweep arc + continuous subtle leading-edge pulse
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + Math.PI * 2 * (pctNum / 100) * sweepProg;
  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, startAngle, endAngle);
  ctx.strokeStyle = BRAND_COLORS.emerald;
  ctx.lineWidth = 24;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Gold leading dot on the ring
  const dotX = ringCx + Math.cos(endAngle) * ringR;
  const dotY = ringCy + Math.sin(endAngle) * ringR;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 10 + Math.sin(localT * 5) * 1.8, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fill();

  // Center numeric counter inside Ring
  ctx.font = '700 64px "Space Grotesk", sans-serif';
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(pctNum * sweepProg)}%`, ringCx, ringCy - 6);
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.emerald;
  ctx.fillText('TERUKUR', ringCx, ringCy + 42);

  // Right-side summary next to ring
  const sideX = ringCx + ringR + 48;
  const sideW = sx + sw - sideX - 38;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fillText('PERGESERAN STATUS', sideX, ringCy - 86);

  ctx.font = isWide ? '700 34px "Space Grotesk", sans-serif' : '700 32px "Space Grotesk", sans-serif';
  const sideLines = wrapText(ctx, block.primary, sideW, isWide ? 4 : 4);
  drawKineticLines(ctx, sideLines, sideX, ringCy - 52, 42, localT - 0.1, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.35,
  });

  // Dual-State Meter Bar ("BOROS -> HEMAT")
  const meterX = sx + 42;
  const meterY = startY + (isWide ? 388 : 420);
  const meterW = sw - 84;
  const meterH = 44;
  const shiftT = easeInOutCubic(clamp((localT - 0.35) / 0.85, 0, 1));
  const isHemat = shiftT > 0.55;

  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = !isHemat ? BRAND_COLORS.crimson : BRAND_COLORS.mutedInk;
  ctx.textAlign = 'left';
  ctx.fillText('✕ BOROS', meterX, meterY - 32);

  ctx.fillStyle = isHemat ? BRAND_COLORS.emerald : BRAND_COLORS.mutedInk;
  ctx.textAlign = 'right';
  ctx.fillText('✓ HEMAT', meterX + meterW, meterY - 32);

  // Meter background
  roundedRectPath(ctx, meterX, meterY, meterW, meterH, 22);
  ctx.fillStyle = BRAND_COLORS.inactiveCard;
  ctx.fill();

  // Animated fill transforming crimson -> emerald
  const fillW = Math.max(60, meterW * (0.28 + 0.72 * shiftT));
  roundedRectPath(ctx, meterX, meterY, fillW, meterH, 22);
  ctx.fillStyle = isHemat ? BRAND_COLORS.emerald : BRAND_COLORS.crimson;
  ctx.fill();

  // Sliding gold marker knob
  const knobX = meterX + fillW - 22;
  ctx.beginPath();
  ctx.arc(knobX, meterY + meterH / 2, 16, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Status pill summary
  ctx.textAlign = 'left';
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.fillStyle = isHemat ? BRAND_COLORS.emerald : BRAND_COLORS.crimson;
  ctx.fillText(
    isHemat ? 'BOROS → HEMAT TERKUNCI · POLA EFISIEN AKTIF' : 'MENGUKUR KEBOCORAN WAKTU…',
    meterX,
    meterY + 66
  );

  drawAliveCardHairline(ctx, meterX, startY + cardH - 12, meterW, prog, BRAND_COLORS.emerald);
}

/** 7. Progressive Stepped Bar Chart (4 stepped bars with fast counter ticks) */
function renderBSteppedBarChart(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 20);
  drawThemedCard(ctx, sx, startY + 20, sw, cardH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 3.5);

  drawTiltedCutoutBadge(ctx, 'STEPPED PROOF · 1X → 3.4X', sx + 38, startY, localT, -2, 'navy');

  // 4 Stepped Bars
  const chartX = sx + 48;
  const chartY = startY + 110;
  const chartW = sw - 96;
  const chartH = isWide ? 245 : 335;

  // Baseline rule
  ctx.strokeStyle = 'rgba(10, 15, 30, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chartX, chartY + chartH);
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.stroke();

  const bars = [
    { label: 'TAHAP 01', pct: 0.24, val: 24, suffix: '%', color: '#d8d1c2' },
    { label: 'TAHAP 02', pct: 0.48, val: 48, suffix: '%', color: '#b9b19f' },
    { label: 'TAHAP 03', pct: 0.74, val: 74, suffix: '%', color: BRAND_COLORS.emerald },
    { label: 'POLA LBP', pct: 0.96, val: 96, suffix: '%', color: BRAND_COLORS.gold },
  ];

  const gap = isWide ? 36 : 24;
  const barW = (chartW - gap * 3) / 4;

  bars.forEach((b, idx) => {
    const bt = easeOutQuart(clamp((localT - 0.12 - idx * 0.11) / 0.48, 0, 1));
    // Subtle alive breathing top on the apex gold bar
    const breath = idx === 3 && bt > 0.95 ? Math.sin(localT * 4) * 4 : 0;
    const bh = Math.max(12, chartH * b.pct * bt + breath);
    const bx = chartX + idx * (barW + gap);
    const by = chartY + chartH - bh;

    roundedRectPath(ctx, bx, by, barW, bh, 14);
    ctx.fillStyle = b.color;
    ctx.fill();

    // Fast animated counter above bar
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillStyle = idx === 3 ? BRAND_COLORS.ink : BRAND_COLORS.mutedInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${Math.round(b.val * bt)}${b.suffix}`, bx + barW / 2, by - 10);

    // Axis label
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillStyle = idx >= 2 ? BRAND_COLORS.ink : BRAND_COLORS.mutedInk;
    ctx.textBaseline = 'top';
    ctx.fillText(b.label, bx + barW / 2, chartY + chartH + 14);
  });

  // Headline copy
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = isWide ? '700 34px "Space Grotesk", sans-serif' : '700 38px "Space Grotesk", sans-serif';
  const lines = wrapText(ctx, block.primary, chartW, isWide ? 2 : 4);
  drawKineticLines(ctx, lines, chartX, chartY + chartH + 58, isWide ? 44 : 50, localT - 0.2, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.4,
  });

  drawAliveCardHairline(ctx, chartX, startY + cardH - 12, chartW, prog, BRAND_COLORS.gold);
}

/* ============================================================================
 * ARCHETYPE C — COMPARISON / BEFORE VS AFTER (4 COMPONENTS)
 * ============================================================================ */

/** 8. Dual-Lane Speed/Timer Race (Slow crimson Jalur Lama vs Fast emerald/gold Jalur LBP) */
function renderCDualLaneRace(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const [oldText, newText] = splitComparisonTexts(block, script);
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 20);
  drawThemedCard(ctx, sx, startY + 20, sw, cardH, 24, activeTheme.cardBg, activeTheme.accent, 3.5);

  drawTiltedCutoutBadge(ctx, 'PERBANDINGAN KECEPATAN', sx + 32, startY, localT, -2, 'gold');

  // Strictly x = cardX + 32 and maxWidth = cardWidth - 64 so text never overflows left or right
  const padX = sx + 32;
  const laneW = sw - 64;
  const raceT = clamp((localT - 0.15) / Math.max(1.1, segDur * 0.62), 0, 1);

  // Lane 1: Jalur Lama (slow crimson, crawls to ~36%)
  const lane1Y = startY + 94;
  const oldProg = easeOutCubic(raceT) * 0.36;
  const oldSeconds = (raceT * 47.4).toFixed(1);

  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillStyle = activeTheme.crimson;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('✕ CARA LAMA (LAMBAT)', padX, lane1Y);
  ctx.textAlign = 'right';
  ctx.fillText(`${oldSeconds} mnt`, padX + laneW, lane1Y);

  roundedRectPath(ctx, padX, lane1Y + 32, laneW, 56, 14);
  ctx.fillStyle = activeTheme.inactiveCard;
  ctx.fill();

  const oldBarW = Math.max(46, laneW * oldProg);
  roundedRectPath(ctx, padX, lane1Y + 32, oldBarW, 56, 14);
  ctx.fillStyle = activeTheme.crimson;
  ctx.fill();

  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = activeTheme.mutedInk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const oldLines = wrapText(ctx, oldText, laneW, 3);
  oldLines.forEach((l, i) => ctx.fillText(l, padX, lane1Y + 102 + i * 32));

  // Lane 2: Jalur Terstruktur (fast emerald/accent surge to 100% finish line!)
  const lane2Y = startY + (isWide ? 295 : 352);
  const fastProg = easeOutQuart(clamp(raceT * 1.35, 0, 1));
  const fastSeconds = (Math.min(1, raceT * 1.35) * 9.2).toFixed(1);

  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillStyle = activeTheme.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('✓ CARA TERSTRUKTUR', padX, lane2Y);
  ctx.textAlign = 'right';
  ctx.fillText(`${fastSeconds} mnt`, padX + laneW, lane2Y);

  roundedRectPath(ctx, padX, lane2Y + 32, laneW, 64, 14);
  ctx.fillStyle = rgbaHex(activeTheme.emerald, 0.12);
  ctx.fill();

  const fastBarW = Math.max(54, laneW * fastProg);
  roundedRectPath(ctx, padX, lane2Y + 32, fastBarW, 64, 14);
  ctx.fillStyle = activeTheme.emerald;
  ctx.fill();

  // Accent speed nose cap
  roundedRectPath(ctx, padX + fastBarW - 22, lane2Y + 32, 22, 64, 10);
  ctx.fillStyle = activeTheme.accent;
  ctx.fill();

  // Finish flag badge on right edge
  if (fastProg > 0.92) {
    const finishT = (fastProg - 0.92) / 0.08;
    drawTiltedCutoutBadge(ctx, 'SELESAI 5× LEBIH CEPAT', padX + laneW - 320, lane2Y - 48, finishT * 0.4, 1.5, 'gold');
  }

  // Strictly reset textAlign to left before wrapping & rendering green lane copy
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = isWide ? '700 32px "Space Grotesk", sans-serif' : '700 36px "Space Grotesk", sans-serif';
  const newLines = wrapText(ctx, newText, laneW, isWide ? 2 : 4);
  drawKineticLines(ctx, newLines, padX, lane2Y + 114, isWide ? 44 : 48, localT - 0.25, {
    textColor: activeTheme.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.5,
  });

  drawAliveCardHairline(ctx, padX, startY + cardH - 12, laneW, prog, activeTheme.emerald);
}

/**
 * 9. Kinetic Gold-Dot Anchor & UI Toggle Switch:
 * Pointer approaches, clicks, and AUTO-HIDES TO 0% BEFORE the switch flips & label changes
 * so it NEVER overlaps text, followed by ripple ring + emerald activation.
 */
function renderCKineticGoldToggle(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardH = isWide ? 550 : Math.min(885, 1235 - startY - 20);
  drawThemedCard(ctx, sx, startY + 20, sw, cardH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 3.5);

  // Kinetic Gold-Dot Vertical Anchor Rail on left inside card
  const railX = sx + 48;
  const railTop = startY + 76;
  const railBot = startY + cardH - 76;
  ctx.strokeStyle = 'rgba(201, 168, 76, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(railX, railTop);
  ctx.lineTo(railX, railBot);
  ctx.stroke();

  const dotY = railTop + (railBot - railTop) * easeInOutCubic(prog);
  ctx.beginPath();
  ctx.arc(railX, dotY, 11, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(railX, dotY, 18 + Math.sin(localT * 4) * 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(201, 168, 76, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const contentX = sx + 96;
  const contentW = sw - 138;

  // Toggle Timeline Choreography:
  // 0.00..0.55s: pointer glides to switch knob
  // 0.55..0.68s: click dip
  // 0.68..0.82s: pointer fades cleanly to 0% BEFORE toggle flips at 0.88s!
  // 0.88s+: switch snaps to emerald ON + ripple ring + status text updates cleanly
  const switchFlipSec = 0.88;
  const isOn = localT >= switchFlipSec;
  const toggleSlide = isOn ? springEase(clamp((localT - switchFlipSec) / 0.32, 0, 1)) : 0;

  // Toggle Widget Box
  const boxY = startY + 78;
  const boxH = 148;
  roundedRectPath(ctx, contentX, boxY, contentW, boxH, 20);
  ctx.fillStyle = isOn ? 'rgba(30, 130, 92, 0.09)' : BRAND_COLORS.paper;
  ctx.fill();
  ctx.strokeStyle = isOn ? BRAND_COLORS.emerald : 'rgba(10, 15, 30, 0.14)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Status label inside box
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = isOn ? BRAND_COLORS.emerald : BRAND_COLORS.mutedInk;
  ctx.fillText(isOn ? 'STATUS · AKTIF' : 'STATUS · NON-AKTIF', contentX + 30, boxY + 32);

  ctx.font = '700 30px "Space Grotesk", sans-serif';
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.fillText(isOn ? '✓ POLA LBP AKTIF' : 'MODE MANUAL LAMA', contentX + 30, boxY + 66);

  // Pill Toggle Switch on right of box
  const swW = 132;
  const swH = 68;
  const swX = contentX + contentW - swW - 30;
  const swY = boxY + (boxH - swH) / 2;

  // Ripple ring upon activation
  if (isOn) {
    const rip = clamp((localT - switchFlipSec) / 0.7, 0, 1);
    if (rip < 1) {
      const exp = easeOutQuart(rip) * 34;
      roundedRectPath(ctx, swX - exp, swY - exp * 0.6, swW + exp * 2, swH + exp * 1.2, (swH + exp * 1.2) / 2);
      ctx.strokeStyle = `rgba(30, 130, 92, ${((1 - rip) * 0.65).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  roundedRectPath(ctx, swX, swY, swW, swH, swH / 2);
  ctx.fillStyle = isOn ? BRAND_COLORS.emerald : '#cfc8ba';
  ctx.fill();

  const knobR = 26;
  const knobX = swX + 34 + toggleSlide * (swW - 68);
  const knobY = swY + swH / 2;
  ctx.beginPath();
  ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = isOn ? BRAND_COLORS.gold : 'rgba(10, 15, 30, 0.12)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pointer glides in, clicks, and VANISHES strictly BEFORE localT = 0.88s (switchFlipSec)
  if (localT < switchFlipSec - 0.04) {
    const approach = easeOutCubic(clamp(localT / 0.55, 0, 1));
    const px = swX + 120 - approach * 82;
    const py = swY + 95 - approach * 54;
    const clickScale = localT >= 0.55 && localT <= 0.68 ? 0.84 : 1;
    const fadeOut = localT > 0.68 ? 1 - clamp((localT - 0.68) / 0.14, 0, 1) : clamp(localT * 4, 0, 1);
    drawGeometricPointer(ctx, px, py, fadeOut, clickScale);
  }

  // Editorial Explanation Copy below toggle
  ctx.font = isWide ? '700 38px "Space Grotesk", sans-serif' : '700 42px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, block.primary, contentW, isWide ? 3 : 5);
  drawKineticLines(ctx, lines, contentX, boxY + boxH + 46, isWide ? 50 : 56, localT - 0.18, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: switchFlipSec,
  });

  drawAliveCardHairline(ctx, contentX, startY + cardH - 12, contentW, prog, BRAND_COLORS.gold);
}

/** 10. Vertical Wipe Slider (Gold divider handle wiping Before -> After LBP) */
function renderCVerticalWipeSlider(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const [beforeText, afterText] = splitComparisonTexts(block, script);
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardY = startY + 24;
  const cardH = isWide ? 535 : Math.min(875, 1235 - startY - 22);

  // Sweep goes smoothly from 18% -> 88% (then gently breathes around 86%..90%)
  const baseSweep = easeInOutCubic(clamp((localT - 0.22) / 1.05, 0, 1));
  const wipeRatio = localT < 1.3 ? 0.16 + 0.72 * baseSweep : 0.88 + Math.sin((localT - 1.3) * 2.4) * 0.025;
  const splitX = sx + sw * wipeRatio;

  // LAYER 1 (Underneath — Full Right/Old "SEBELUM" state)
  ctx.save();
  roundedRectPath(ctx, sx, cardY, sw, cardH, 24);
  ctx.fillStyle = BRAND_COLORS.inactiveCard;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 76, 76, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.crimson;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('✕ SEBELUM', sx + sw - 38, cardY + 36);

  ctx.font = isWide ? '600 36px "Plus Jakarta Sans", sans-serif' : '600 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = BRAND_COLORS.mutedInk;
  ctx.textAlign = 'left';
  const oldLines = wrapText(ctx, beforeText, sw - 84, 5);
  oldLines.forEach((l, i) => ctx.fillText(l, sx + 42, cardY + 120 + i * 52));
  ctx.restore();

  // LAYER 2 (Clipped Left-to-Right — Crisp "SESUDAH · POLA LBP" gold-framed reveal)
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx - 4, cardY - 4, splitX - sx + 4, cardH + 8);
  ctx.clip();

  drawThemedCard(ctx, sx, cardY, sw, cardH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 4.5);

  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('✓ SESUDAH · POLA LBP', sx + 42, cardY + 36);

  ctx.font = isWide ? '700 44px "Space Grotesk", sans-serif' : '700 46px "Space Grotesk", sans-serif';
  const newLines = wrapText(ctx, afterText, sw - 92, isWide ? 4 : 6);
  drawKineticLines(ctx, newLines, sx + 42, cardY + 120, isWide ? 56 : 60, localT - 0.15, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.45,
  });

  drawAliveCardHairline(ctx, sx + 42, cardY + cardH - 26, sw - 84, prog, BRAND_COLORS.gold);
  ctx.restore();

  // Vertical Gold Wipe Slider Beam + Geometric Handle
  ctx.save();
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fillRect(splitX - 3, cardY - 8, 6, cardH + 16);

  const handleY = cardY + cardH * 0.5;
  ctx.beginPath();
  ctx.arc(splitX, handleY, 26, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.navy;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⇄', splitX, handleY + 1);
  ctx.restore();
}

/** 11. Dual-Card Reveal (Left wrong card dims & struck crimson, Right gold-framed card blooms) */
function renderCDualCardReveal(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const [wrongText, rightText] = splitComparisonTexts(block, script);
  const strikeStart = Math.min(segDur * 0.36, 0.95);
  const strikeProg = easeOutQuart(clamp((localT - strikeStart) / 0.34, 0, 1));
  const dimPhase = easeOutCubic(clamp((localT - strikeStart) / 0.3, 0, 1));
  const goldBloom = springEase(clamp((localT - strikeStart * 0.9) / 0.44, 0, 1));

  const gap = isWide ? 36 : 26;
  const cardW = isWide ? (sw - gap) / 2 : sw;
  const cardH = isWide ? 520 : Math.min(410, Math.floor((1235 - startY - 48) / 2));
  const leftX = sx;
  const leftY = startY + 24;
  const rightX = isWide ? sx + cardW + gap : sx;
  const rightY = isWide ? startY + 24 : startY + 24 + cardH + gap;

  // Left/Top Card: Wrong Habit (dims + crimson strikethrough)
  ctx.save();
  ctx.globalAlpha = 1 - dimPhase * 0.48;
  roundedRectPath(ctx, leftX, leftY, cardW, cardH, 22);
  ctx.fillStyle = dimPhase > 0.25 ? BRAND_COLORS.inactiveCard : BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 76, 76, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.crimson;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('✕ CARA LAMA', leftX + 34, leftY + 30);

  ctx.font = isWide ? '600 32px "Plus Jakarta Sans", sans-serif' : '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = BRAND_COLORS.ink;
  const wLines = wrapText(ctx, wrongText, cardW - 68, isWide ? 5 : 4);
  wLines.forEach((l, i) => {
    const ly = leftY + 78 + i * 44;
    ctx.fillText(l, leftX + 34, ly);
    if (strikeProg > 0.01) {
      const lw = ctx.measureText(l).width;
      ctx.strokeStyle = BRAND_COLORS.crimson;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(leftX + 30, ly + 18);
      ctx.lineTo(leftX + 30 + (lw + 8) * strikeProg, ly + 18);
      ctx.stroke();
    }
  });
  ctx.restore();

  // Right/Bottom Card: Gold-Framed LBP Pattern (blooms forward with spring!)
  const floatY = Math.sin(localT * 2.5) * 2.5;
  ctx.save();
  ctx.translate(rightX + cardW / 2, rightY + cardH / 2 + floatY);
  const scale = 0.95 + 0.05 * goldBloom;
  ctx.scale(scale, scale);
  ctx.translate(-(rightX + cardW / 2), -(rightY + cardH / 2));

  roundedRectPath(ctx, rightX, rightY, cardW, cardH, 22);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  drawTiltedCutoutBadge(ctx, '✓ POLA LBP', rightX + 32, rightY - 18, localT - 0.15, -1.6, 'emerald');

  ctx.font = isWide ? '700 34px "Space Grotesk", sans-serif' : '700 33px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const rLines = wrapText(ctx, rightText, cardW - 68, isWide ? 5 : 4);
  drawKineticLines(ctx, rLines, rightX + 34, rightY + 62, 46, localT - 0.12, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: strikeStart + 0.12,
  });

  drawAliveCardHairline(ctx, rightX + 34, rightY + cardH - 20, cardW - 68, clamp(localT / segDur, 0, 1), BRAND_COLORS.gold);
  ctx.restore();
}

/* ============================================================================
 * ARCHETYPE D — STEP-BY-STEP PROMPT & UI DEMO (5 COMPONENTS)
 * ============================================================================ */

/** 12. Borderless Prompt Card with Active Focus Dimming + Dynamic Pin-Dot ("BAGIAN 01" -> "02" -> "03") */
function renderDBorderlessPinDot(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  blockIdx: number,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  // Build visible contextual parts from actual script blocks only (zero stray placeholder sentences)
  const stepItems = [
    blockIdx > 0 ? script.blocks[blockIdx - 1]?.primary : script.konsep,
    block.primary,
    script.blocks[blockIdx + 1]?.primary ?? script.cta,
  ].filter(Boolean);
  const activeSlot = 1; // Middle slot is the current active step

  // Dynamic Pin-Dot badge header
  const partNum = String(blockIdx + 1).padStart(2, '0');
  drawTiltedCutoutBadge(ctx, `BAGIAN ${partNum}`, sx, startY, localT, -1.8, 'gold');

  const railX = sx + 22;
  const listTop = startY + 68;
  const rowGap = isWide ? 18 : 22;
  const inactiveH = isWide ? 115 : 148;
  const activeH = isWide ? 225 : 310;

  // Vertical pin rail
  const totalH = inactiveH * 2 + activeH + rowGap * 2;
  ctx.strokeStyle = 'rgba(10, 15, 30, 0.12)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(railX, listTop + 20);
  ctx.lineTo(railX, listTop + totalH - 20);
  ctx.stroke();

  // Single Dynamic Pin-Dot gliding smoothly from previous slot to active slot
  const dotFromY = listTop + inactiveH * 0.5;
  const dotToY = listTop + inactiveH + rowGap + activeH * 0.42;
  const dotY = dotFromY + (dotToY - dotFromY) * springEase(clamp(localT / 0.48, 0, 1));

  ctx.beginPath();
  ctx.arc(railX, dotY, 12, 0, Math.PI * 2);
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(railX, dotY, 20 + Math.sin(localT * 4.5) * 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(201, 168, 76, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  let curY = listTop;
  stepItems.forEach((txt, i) => {
    const isActive = i === activeSlot;
    const h = isActive ? activeH : inactiveH;
    const cardX = sx + 56;
    const cardW = sw - 56;
    const numLabel = `BAGIAN ${String(Math.max(1, blockIdx + i)).padStart(2, '0')}`;

    ctx.save();
    if (!isActive) {
      ctx.globalAlpha = 0.46; // Active Focus Dimming
      roundedRectPath(ctx, cardX, curY, cardW, h, 18);
      ctx.fillStyle = BRAND_COLORS.inactiveCard;
      ctx.fill();

      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillStyle = BRAND_COLORS.mutedInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(numLabel, cardX + 28, curY + 22);

      ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
      const lns = wrapText(ctx, txt || '', cardW - 56, 2);
      lns.forEach((l, li) => ctx.fillText(l, cardX + 28, curY + 54 + li * 34));
    } else {
      const sp = springEase(clamp(localT / 0.4, 0, 1));
      ctx.translate(0, (1 - sp) * 18);

      // Borderless pure white spotlight card with subtle gold left bar
      roundedRectPath(ctx, cardX, curY, cardW, h, 22);
      ctx.fillStyle = BRAND_COLORS.white;
      ctx.fill();
      roundedRectPath(ctx, cardX, curY + 24, 8, h - 48, 4);
      ctx.fillStyle = BRAND_COLORS.gold;
      ctx.fill();

      ctx.font = '700 19px "JetBrains Mono", monospace';
      ctx.fillStyle = BRAND_COLORS.gold;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`● ${numLabel} · AKTIF`, cardX + 34, curY + 28);

      ctx.font = isWide ? '700 36px "Space Grotesk", sans-serif' : '700 40px "Space Grotesk", sans-serif';
      const lns = wrapText(ctx, txt || '', cardW - 72, isWide ? 3 : 4);
      drawKineticLines(ctx, lns, cardX + 34, curY + 68, isWide ? 48 : 54, localT, {
        textColor: BRAND_COLORS.ink,
        stabiloLineIndex: 0,
        stabiloStartSec: 0.28,
      });

      drawAliveCardHairline(ctx, cardX + 34, curY + h - 20, cardW - 68, prog, BRAND_COLORS.gold);
    }
    ctx.restore();
    curY += h + rowGap;
  });
}

/** 13. Simulated Prompt Terminal (char-by-char typing + matte gold #c9a84c on [variabel]) */
function renderDPromptTerminal(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  blockIdx: number,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const cardY = startY + 24;
  const cardH = isWide ? 535 : Math.min(875, 1235 - startY - 20);
  const sp = springEase(clamp(localT / 0.36, 0, 1));

  ctx.save();
  ctx.translate(0, (1 - sp) * 24);

  // Dark Terminal Surface
  drawThemedCard(ctx, sx, cardY, sw, cardH, 24, activeTheme.terminalBg, rgbaHex(activeTheme.accent, 0.6), 3, true);

  // Top Terminal Bar
  roundedRectPath(ctx, sx, cardY, sw, 68, 24);
  ctx.fillStyle = activeTheme.darkCard;
  ctx.fill();
  ctx.fillRect(sx, cardY + 42, sw, 26);

  const dotColors = [activeTheme.crimson, activeTheme.accent, activeTheme.emerald];
  dotColors.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(sx + 36 + i * 24, cardY + 34, 7, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = activeTheme.accent;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('CONTOH PERINTAH SIAP SALIN', sx + sw - 34, cardY + 34);

  // Character-by-character typing calculation synced to 72% of segment duration
  const promptText = block.primary;
  const typingDur = Math.min(segDur * 0.72, 2.8);
  const typeProg = clamp((localT - 0.16) / Math.max(0.4, typingDur), 0, 1);
  const visibleChars = Math.max(1, Math.floor(promptText.length * typeProg));
  const typedText = promptText.slice(0, visibleChars);

  // Tokenize typedText so every [variabel] glows matte gold #c9a84c
  const fontSize = isWide ? 34 : 33;
  const lineH = Math.round(fontSize * 1.48);
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const padX = sx + 40;
  const maxTextW = sw - 80;
  let curX = padX;
  let curY = cardY + 104;

  // Prompt chevron
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fillText('>', curX, curY);
  curX += ctx.measureText('> ').width;

  const tokens = typedText.split(/(\[[^\]]*\]?)/g).filter(Boolean);
  for (const tok of tokens) {
    const isVar = tok.startsWith('[');
    const words = tok.split(/(\s+)/);
    for (const part of words) {
      if (!part) continue;
      const pw = ctx.measureText(part).width;
      if (curX + pw > padX + maxTextW && curX > padX) {
        curX = padX;
        curY += lineH;
      }
      if (curY > cardY + cardH - 110) break;

      if (isVar && part.trim().length > 0) {
        roundedRectPath(ctx, curX - 4, curY - 4, pw + 8, fontSize + 10, 6);
        ctx.fillStyle = 'rgba(201, 168, 76, 0.22)';
        ctx.fill();
        ctx.fillStyle = BRAND_COLORS.gold;
      } else {
        ctx.fillStyle = BRAND_COLORS.white;
      }
      ctx.fillText(part, curX, curY);
      curX += pw;
    }
  }

  // Blinking matte gold terminal cursor (anti-diam continuous pulse)
  if (Math.floor(localT * 3.2) % 2 === 0 && curY <= cardY + cardH - 110) {
    ctx.fillStyle = BRAND_COLORS.gold;
    ctx.fillRect(curX + 4, curY + 2, 14, fontSize);
  }

  // Bottom legend strip
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('[VARIABEL EMAS] = GANTI SESUAI KONTEKS KERJAMU', padX, cardY + cardH - 58);

  drawAliveCardHairline(ctx, padX, cardY + cardH - 22, maxTextW, prog, BRAND_COLORS.gold);
  ctx.restore();
}

/** 14. Card Fan-Out Showcase (3 editorial cards fanning out like a deck with active center spotlight) */
function renderDCardFanOut(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  const fanT = springEase(clamp(localT / 0.56, 0, 1));
  const cx = sx + sw / 2;
  const cy = startY + (isWide ? 300 : 395);
  const cardW = isWide ? 560 : 540;
  const cardH = isWide ? 360 : 470;
  const breath = Math.sin(localT * 2.4) * 0.9;

  const cards = [
    {
      angle: (-8.5 - breath) * fanT,
      dx: -(isWide ? 340 : 120) * fanT,
      dy: 28 * fanT,
      bg: BRAND_COLORS.inactiveCard,
      tag: '01 · KONTEKS',
      text: script.konsep,
      active: false,
    },
    {
      angle: (8.5 + breath) * fanT,
      dx: (isWide ? 340 : 120) * fanT,
      dy: 28 * fanT,
      bg: '#e5dfd1',
      tag: '03 · OUTPUT',
      text: script.cta,
      active: false,
    },
    {
      angle: 0,
      dx: 0,
      dy: -16 * fanT + Math.sin(localT * 2.8) * 3,
      bg: BRAND_COLORS.white,
      tag: '02 · INTI AKSI',
      text: block.primary,
      active: true,
    },
  ];

  cards.forEach((c) => {
    ctx.save();
    ctx.translate(cx + c.dx, cy + c.dy);
    ctx.rotate((c.angle * Math.PI) / 180);

    // Shadow
    roundedRectPath(ctx, -cardW / 2 + 8, -cardH / 2 + 10, cardW, cardH, 24);
    ctx.fillStyle = c.active ? 'rgba(10, 15, 30, 0.18)' : 'rgba(10, 15, 30, 0.08)';
    ctx.fill();

    roundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 24);
    ctx.fillStyle = c.bg;
    ctx.fill();
    if (c.active) {
      ctx.strokeStyle = BRAND_COLORS.gold;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillStyle = c.active ? BRAND_COLORS.gold : BRAND_COLORS.mutedInk;
    ctx.fillText(c.tag, -cardW / 2 + 34, -cardH / 2 + 34);

    ctx.font = c.active
      ? '700 38px "Space Grotesk", sans-serif'
      : '600 26px "Plus Jakarta Sans", sans-serif';
    const lns = wrapText(ctx, c.text, cardW - 68, c.active ? 5 : 4);
    if (c.active) {
      drawKineticLines(ctx, lns, -cardW / 2 + 34, -cardH / 2 + 84, 50, localT - 0.14, {
        textColor: BRAND_COLORS.ink,
        stabiloLineIndex: 0,
        stabiloStartSec: 0.42,
      });
      drawAliveCardHairline(ctx, -cardW / 2 + 34, cardH / 2 - 26, cardW - 68, prog, BRAND_COLORS.gold);
    } else {
      ctx.fillStyle = BRAND_COLORS.mutedInk;
      lns.forEach((l, i) => ctx.fillText(l, -cardW / 2 + 34, -cardH / 2 + 82 + i * 38));
    }
    ctx.restore();
  });
}

/** 15. Keyboard Shortcut Switcher ("Ctrl + K" tactile keycap press + command palette dropdown) */
function renderDKeyboardShortcut(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  // Tactile keycap depression around t = 0.42s..0.66s
  const pressed = localT >= 0.38 && localT <= 0.66;
  const paletteOpen = localT >= 0.56;
  const palSp = springEase(clamp((localT - 0.56) / 0.36, 0, 1));

  const drawKeycap = (label: string, x: number, y: number, w: number, h: number, isDown: boolean) => {
    const dep = isDown ? 8 : 0;
    // Keycap base bevel
    roundedRectPath(ctx, x, y + 10, w, h, 18);
    ctx.fillStyle = '#070b16';
    ctx.fill();

    // Keycap top surface
    roundedRectPath(ctx, x, y + dep, w, h, 18);
    ctx.fillStyle = isDown ? BRAND_COLORS.gold : BRAND_COLORS.navy;
    ctx.fill();
    ctx.strokeStyle = BRAND_COLORS.gold;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = '700 42px "JetBrains Mono", monospace';
    ctx.fillStyle = isDown ? BRAND_COLORS.navy : BRAND_COLORS.white;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + dep + h / 2 + 2);
  };

  const keysY = startY + 28;
  const keyH = 104;
  const ctrlW = 190;
  const kW = 128;
  const plusW = 64;
  const totalKeysW = ctrlW + plusW + kW;
  const startKeysX = sx + (sw - totalKeysW) / 2;

  drawKeycap('Ctrl', startKeysX, keysY, ctrlW, keyH, pressed);
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillStyle = BRAND_COLORS.mutedInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', startKeysX + ctrlW + plusW / 2, keysY + keyH / 2);
  drawKeycap('K', startKeysX + ctrlW + plusW, keysY, kW, keyH, pressed);

  // Command Palette Dropdown Card blooming after Ctrl + K press
  const palY = keysY + keyH + 42;
  const palH = isWide ? 385 : 535;

  ctx.save();
  ctx.globalAlpha = paletteOpen ? clamp((localT - 0.52) * 5, 0, 1) : 0.3;
  ctx.translate(0, paletteOpen ? (1 - palSp) * 26 : 26);

  roundedRectPath(ctx, sx, palY, sw, palH, 24);
  ctx.fillStyle = BRAND_COLORS.terminalBg;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Command input bar
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('⌘ COMMAND SWITCHER · AKSI CEPAT LBP', sx + 38, palY + 30);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 28, palY + 72);
  ctx.lineTo(sx + sw - 28, palY + 72);
  ctx.stroke();

  // Highlighted Active Command Row
  const activeRowY = palY + 96;
  const activeRowH = isWide ? 175 : 230;
  roundedRectPath(ctx, sx + 28, activeRowY, sw - 56, activeRowH, 16);
  ctx.fillStyle = 'rgba(201, 168, 76, 0.14)';
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = isWide ? '700 34px "Space Grotesk", sans-serif' : '700 36px "Space Grotesk", sans-serif';
  const lns = wrapText(ctx, block.primary, sw - 116, isWide ? 3 : 4);
  drawKineticLines(ctx, lns, sx + 56, activeRowY + 30, 46, Math.max(0, localT - 0.58), {
    textColor: BRAND_COLORS.white,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.25,
    stabiloColor: 'rgba(30, 130, 92, 0.35)',
  });

  // Secondary command suggestions below
  const hints = ['↳ Terapkan Template Terstruktur', '↳ Kunci Format & Batas Kata'];
  hints.forEach((h, i) => {
    const hy = activeRowY + activeRowH + 22 + i * 52;
    if (hy + 36 < palY + palH - 28) {
      ctx.font = '500 22px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.fillText(h, sx + 42, hy);
    }
  });

  drawAliveCardHairline(ctx, sx + 38, palY + palH - 22, sw - 76, prog, BRAND_COLORS.emerald);
  ctx.restore();
}

/** 16. Simulated AI Workspace Stepper + 2x2 Bento Grid Showcase */
function renderDWorkspaceBento(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const isWide = ratio === '16:9';
  const prog = clamp(localT / Math.max(0.5, segDur), 0, 1);

  // 1. Simulated AI Workspace Stepper Header (01 -> 02 -> 03 advancing live)
  const stepY = startY + 14;
  const stepH = 74;
  roundedRectPath(ctx, sx, stepY, sw, stepH, 16);
  ctx.fillStyle = BRAND_COLORS.navy;
  ctx.fill();

  const steps = ['01 KONTEKS', '02 POLA', '03 OUTPUT'];
  const activeStepIdx = prog < 0.33 ? 0 : prog < 0.68 ? 1 : 2;
  const segW = (sw - 32) / 3;

  steps.forEach((label, i) => {
    const bx = sx + 16 + i * segW;
    const isCur = i === activeStepIdx;
    const isDone = i < activeStepIdx;

    if (isCur) {
      roundedRectPath(ctx, bx + 4, stepY + 12, segW - 8, stepH - 24, 10);
      ctx.fillStyle = BRAND_COLORS.gold;
      ctx.fill();
    }

    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillStyle = isCur
      ? BRAND_COLORS.navy
      : isDone
      ? BRAND_COLORS.emerald
      : 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isDone ? `✓ ${label}` : label, bx + segW / 2, stepY + stepH / 2 + 1);
  });

  // 2. 2x2 Bento Grid Showcase underneath (tiles spotlight sequentially with stepper!)
  const gridY = stepY + stepH + 26;
  const gap = 20;
  const tileW = (sw - gap) / 2;
  const tileH = isWide ? 210 : 300;
  const activeTile = Math.min(3, Math.floor(prog * 4));

  const tiles = [
    {
      tag: '01 · INTI',
      title: block.primary,
      accent: BRAND_COLORS.gold,
      metric: 'AKTIF',
    },
    {
      tag: '02 · KONTEKS',
      title: script.konsep,
      accent: BRAND_COLORS.emerald,
      metric: 'TERKUNCI',
    },
    {
      tag: '03 · STRUKTUR',
      title: 'Peran jelas + format ringkas + batas hasil tegas.',
      accent: BRAND_COLORS.navy,
      metric: '3 LAPIS',
    },
    {
      tag: '04 · HASIL',
      title: script.cta,
      accent: BRAND_COLORS.gold,
      metric: 'SIAP PAKAI',
    },
  ];

  tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = sx + col * (tileW + gap);
    const ty = gridY + row * (tileH + gap);
    const isSpot = idx === activeTile;
    const tileSp = springEase(clamp((localT - idx * 0.08) / 0.36, 0, 1));

    ctx.save();
    ctx.translate(0, (1 - tileSp) * 20);

    roundedRectPath(ctx, tx, ty, tileW, tileH, 20);
    ctx.fillStyle = isSpot ? BRAND_COLORS.white : BRAND_COLORS.inactiveCard;
    ctx.fill();
    if (isSpot) {
      ctx.strokeStyle = BRAND_COLORS.gold;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Top tag + status pill
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillStyle = isSpot ? BRAND_COLORS.emerald : BRAND_COLORS.mutedInk;
    ctx.fillText(tile.tag, tx + 24, ty + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = isSpot ? BRAND_COLORS.gold : BRAND_COLORS.mutedInk;
    ctx.fillText(tile.metric, tx + tileW - 24, ty + 24);

    ctx.textAlign = 'left';
    ctx.font = isWide ? '700 25px "Space Grotesk", sans-serif' : '700 27px "Space Grotesk", sans-serif';
    ctx.fillStyle = isSpot ? BRAND_COLORS.ink : BRAND_COLORS.mutedInk;
    const lns = wrapText(ctx, tile.title, tileW - 48, isWide ? 3 : 5);
    lns.forEach((l, li) => ctx.fillText(l, tx + 24, ty + 64 + li * 36));

    // Mini animated progress bar inside active Bento tile
    drawAliveCardHairline(
      ctx,
      tx + 24,
      ty + tileH - 20,
      tileW - 48,
      isSpot ? (prog * 4) % 1 || 1 : idx < activeTile ? 1 : 0.15,
      isSpot ? BRAND_COLORS.gold : 'rgba(10, 15, 30, 0.2)'
    );
    ctx.restore();
  });
}

/* ============================================================================
 * MASTER DISPATCHER FOR ALL 16 LBP MOTION GRAPHIC COMPONENTS
 * ============================================================================ */

export function renderLbpMotionComponent(
  ctx: CanvasRenderingContext2D,
  componentId: MotionComponentId,
  script: StudioScript,
  seg: TimelineSegment,
  block: ScriptBlock,
  blockIdx: number,
  ratio: AspectRatioId,
  stageTop: number,
  localT: number,
  segDur: number,
  theme?: ResolvedBrandTheme
): void {
  activeTheme = theme ?? resolveBrandTheme();
  const hasSilenceDrop = Boolean(seg.hasAutoSilenceDrop || block.kind === 'hening');

  switch (componentId) {
    // Archetype A (3)
    case 'a_hero_capacity_gauge':
      renderAHeroCapacityGauge(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'a_dim_overlay_badges':
      renderADimOverlayBadges(ctx, script, block, ratio, stageTop, localT, segDur, hasSilenceDrop);
      break;
    case 'a_wrong_strikethrough_stamp':
      renderAWrongStrikethroughStamp(ctx, block, ratio, stageTop, localT, segDur, hasSilenceDrop);
      break;

    // Archetype B (4)
    case 'b_timeblock_24h':
      renderBTimeblock24h(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'b_search_counter_flip':
      renderBSearchCounterFlip(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'b_ring_gauge_meter':
      renderBRingGaugeMeter(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'b_stepped_bar_chart':
      renderBSteppedBarChart(ctx, block, ratio, stageTop, localT, segDur);
      break;

    // Archetype C (4)
    case 'c_dual_lane_race':
      renderCDualLaneRace(ctx, script, block, ratio, stageTop, localT, segDur);
      break;
    case 'c_kinetic_gold_toggle':
      renderCKineticGoldToggle(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'c_vertical_wipe_slider':
      renderCVerticalWipeSlider(ctx, script, block, ratio, stageTop, localT, segDur);
      break;
    case 'c_dual_card_reveal':
      renderCDualCardReveal(ctx, script, block, ratio, stageTop, localT, segDur);
      break;

    // Archetype D (5)
    case 'd_borderless_pindot':
      renderDBorderlessPinDot(ctx, script, block, blockIdx, ratio, stageTop, localT, segDur);
      break;
    case 'd_prompt_terminal':
      renderDPromptTerminal(ctx, block, blockIdx, ratio, stageTop, localT, segDur);
      break;
    case 'd_card_fanout':
      renderDCardFanOut(ctx, script, block, ratio, stageTop, localT, segDur);
      break;
    case 'd_keyboard_shortcut':
      renderDKeyboardShortcut(ctx, block, ratio, stageTop, localT, segDur);
      break;
    case 'd_workspace_bento':
      renderDWorkspaceBento(ctx, script, block, ratio, stageTop, localT, segDur);
      break;
  }
}
