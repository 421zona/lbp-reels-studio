import {
  AspectRatioId,
  BRAND_COLORS,
  ResolvedBrandTheme,
  resolveBrandTheme,
  resolveMotionAndFoley,
  ScriptBlock,
  StudioScript,
  TimelinePlan,
  TimelineSegment,
  VIDEO_SPEC,
} from '../types/studio';
import { renderLbpMotionComponent } from './motionComponents';

let activeTheme: ResolvedBrandTheme = resolveBrandTheme();

function rgbaFromHex(hex: string, alpha: number): string {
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

/**
 * Damped harmonic spring physics: subtle editorial overshoot (~5%) then authoritative lock-in.
 */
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
  lineWidth = 3.5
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
    ctx.fillStyle = activeTheme.cardBg;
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
 * Draws staggered kinetic text lines with optional animated matte gold stabilo sweep (#c9a84c) behind a chosen line.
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
    stabiloHeight?: number;
  }
): number {
  const textColor = options?.textColor ?? activeTheme.ink;
  const stabiloIdx = options?.stabiloLineIndex ?? -1;
  const stabiloStart = options?.stabiloStartSec ?? 0.22;
  const stabiloColor = options?.stabiloColor ?? rgbaFromHex(activeTheme.accent, 0.34);
  const stabiloHeight = options?.stabiloHeight ?? Math.round(lineHeight * 0.72);

  let y = startY;
  lines.forEach((line, idx) => {
    const lineT = clamp((localT - idx * 0.075) / 0.36, 0, 1);
    const sp = springEase(lineT);
    const offsetY = (1 - sp) * 24;
    const alpha = clamp(lineT * 1.4, 0, 1);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.globalAlpha = alpha;

    // Animated accent stabilo highlighter sweep behind target line
    if (idx === stabiloIdx) {
      const sweep = easeOutQuart((localT - stabiloStart) / 0.42);
      if (sweep > 0.01) {
        const lineW = ctx.measureText(line).width;
        const padX = 10;
        const barY = y + offsetY + lineHeight * 0.14;
        roundedRectPath(
          ctx,
          x - padX,
          barY,
          (lineW + padX * 2) * sweep,
          stabiloHeight,
          6
        );
        ctx.fillStyle = stabiloColor;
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
 * Draws a tilted editorial paper badge strictly rotated -2 degrees.
 */
function drawTiltedPaperBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  localT: number,
  accent: 'gold' | 'emerald' | 'crimson' | 'navy' = 'gold'
): void {
  const sp = springEase(clamp(localT / 0.38, 0, 1));
  const text = label.toUpperCase();

  ctx.save();
  ctx.font = '700 20px "JetBrains Mono", monospace';
  const w = ctx.measureText(text).width + 38;
  const h = 42;

  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((-2 * Math.PI) / 180); // Strictly -2 deg paper slip
  const scale = 0.86 + 0.14 * sp;
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(localT * 3.5, 0, 1);

  // Subtle flat offset paper shadow
  roundedRectPath(ctx, -w / 2 + 4, -h / 2 + 4, w, h, 6);
  ctx.fillStyle = 'rgba(10, 15, 30, 0.14)';
  ctx.fill();

  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 6);
  ctx.fillStyle =
    accent === 'gold'
      ? BRAND_COLORS.gold
      : accent === 'emerald'
      ? BRAND_COLORS.emerald
      : accent === 'crimson'
      ? BRAND_COLORS.crimson
      : BRAND_COLORS.navy;
  ctx.fill();

  ctx.fillStyle = accent === 'gold' ? BRAND_COLORS.navy : BRAND_COLORS.white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

/**
 * Draws an editorial rubber stamp rotated strictly -7 degrees with spring slam-in.
 */
function drawTiltedStamp(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  slamT: number,
  color: string = BRAND_COLORS.emerald
): void {
  if (slamT <= 0) return;
  const sp = springEase(clamp(slamT / 0.32, 0, 1));
  const scale = 1.42 - 0.42 * sp;
  const alpha = clamp(slamT * 5, 0, 0.94);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-7 * Math.PI) / 180); // Strictly -7 deg stamp
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.font = '700 22px "JetBrains Mono", monospace';
  const tw = ctx.measureText(label).width;
  const w = tw + 42;
  const h = 54;

  // Double-framed stamp border
  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = 'rgba(244, 241, 234, 0.9)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();

  roundedRectPath(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 5);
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
 * Applies micro camera motion (1.00 -> 1.025 gentle push-in + micro-pan) within a scene.
 */
function applyMicroCamera(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  seedSign = 1
): void {
  const p = clamp(progress, 0, 1);
  const scale = 1.0 + 0.025 * p;
  const panX = seedSign * 7 * (p - 0.5);
  const panY = -6 * (p - 0.5);

  ctx.translate(w / 2 + panX, h / 2 + panY);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);
}

/**
 * Watermark "@learningbyprompting" in safe corner:
 * - 9:16: bottom-left x=110, y=1760 (cleanly below VO zone y=1280..1650)
 * - 16:9: top-right safe corner x=1800, y=74 right-aligned (NEVER bottom-right!)
 */
function drawBrandWatermark(
  ctx: CanvasRenderingContext2D,
  ratio: AspectRatioId,
  darkBg: boolean
): void {
  ctx.save();
  const cfg = VIDEO_SPEC.ratios[ratio];
  const handle = activeTheme.watermark || VIDEO_SPEC.brandHandle;

  if (ratio === '9:16') {
    const x = cfg.safeX;
    const y = cfg.footerY;
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(x, y - 22, 10, 26);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.28)' : 'rgba(10,15,30,0.22)';
    ctx.fillRect(x + 14, y - 12, 10, 16);

    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.84)' : rgbaFromHex(activeTheme.ink, 0.72);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(handle, x + 38, y);
  } else {
    // 16:9 YouTube Safe Top-Right Corner (avoids YouTube duration pill & subscribe watermark in bottom-right)
    const rightX = cfg.safeMaxX;
    const y = cfg.footerY;
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(handle).width;

    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(rightX - textW - 34, y - 20, 9, 24);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.28)' : 'rgba(10,15,30,0.22)';
    ctx.fillRect(rightX - textW - 21, y - 11, 9, 15);

    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.86)' : rgbaFromHex(activeTheme.ink, 0.74);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(handle, rightX, y);
  }
  ctx.restore();
}

function drawTagPill(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  maxWidth: number,
  darkBg: boolean
): void {
  const cleaned = (label || '').trim();
  const text = (
    !cleaned || /^pola\s+prompting(?:\s+v2)?$/i.test(cleaned)
      ? 'STUDI KASUS · LBP'
      : cleaned
  ).toUpperCase();
  ctx.save();
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const textW = ctx.measureText(text).width;
  const pillW = Math.min(maxWidth, textW + 56);
  const pillH = 48;

  // Solid accent pill on dark Hook/Outro; clean editorial pill on Body paper
  roundedRectPath(ctx, x, y, pillW, pillH, pillH / 2);
  ctx.fillStyle = darkBg ? activeTheme.accent : activeTheme.inactiveCard;
  ctx.fill();

  ctx.fillStyle = darkBg ? activeTheme.accentTextOnAccent : activeTheme.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 28, y + pillH / 2 + 1, pillW - 44);
  ctx.restore();
}

/**
 * Parses a PROMPT: string into tokens separating plain text and [variable] highlights.
 */
interface PromptToken {
  text: string;
  isVar: boolean;
}

function tokenizePromptText(text: string): PromptToken[] {
  const tokens: PromptToken[] = [];
  const regex = /(\[[^\]]+\])/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: text.slice(lastIdx, match.index), isVar: false });
    }
    tokens.push({ text: match[1], isVar: true });
    lastIdx = match.index + match[1].length;
  }
  if (lastIdx < text.length) {
    tokens.push({ text: text.slice(lastIdx), isVar: false });
  }
  return tokens;
}

/**
 * Renders typewriter-animated prompt text with matte gold highlight boxes on [variabel].
 */
function drawPromptTypewriter(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  fontSize: number,
  visibleChars: number,
  showCursor: boolean
): void {
  ctx.save();
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const tokens = tokenizePromptText(text);
  let remaining = visibleChars;
  let curX = x;
  let curY = y;

  for (const tok of tokens) {
    if (remaining <= 0) break;
    const slice = tok.text.slice(0, remaining);
    remaining -= slice.length;

    if (tok.isVar) {
      // Keep [variable] intact on line wrap if possible
      const fullW = ctx.measureText(slice).width + 16;
      if (curX > x && curX + fullW > x + maxWidth) {
        curX = x;
        curY += lineHeight;
      }

      // Matte gold highlight pill behind [variabel]
      roundedRectPath(ctx, curX - 4, curY - 4, fullW - 6, fontSize + 12, 6);
      ctx.fillStyle = 'rgba(201, 168, 76, 0.24)';
      ctx.fill();
      ctx.strokeStyle = BRAND_COLORS.gold;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = BRAND_COLORS.gold;
      ctx.fillText(slice, curX + 4, curY);
      curX += fullW;
    } else {
      const words = slice.split(/(\s+)/);
      for (const word of words) {
        if (!word) continue;
        const ww = ctx.measureText(word).width;
        if (word.trim() && curX > x && curX + ww > x + maxWidth) {
          curX = x;
          curY += lineHeight;
        }
        ctx.fillStyle = '#f3f4f6';
        ctx.fillText(word, curX, curY);
        curX += ww;
      }
    }
  }

  // Blinking matte gold terminal block cursor
  if (showCursor) {
    ctx.fillStyle = BRAND_COLORS.gold;
    ctx.fillRect(curX + 4, curY + 2, Math.round(fontSize * 0.45), fontSize);
  }

  ctx.restore();
}

/**
 * Scene 1: Hook Pembuka (Flat Solid Deep Navy #0a0f1e — NO grid, dots, or gradient)
 */
function renderHookScene(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  ratio: AspectRatioId,
  localT: number,
  segDur: number,
  isStaticCover = false
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';
  const progFrac = isStaticCover ? 1 : clamp(localT / Math.max(0.1, segDur), 0, 1);

  // Strictly flat solid dark brand background (no grid, no gradient)
  ctx.fillStyle = activeTheme.darkBg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (!isStaticCover) {
    applyMicroCamera(ctx, W, H, localT / Math.max(0.1, segDur), 1);
  }

  if (!isWide) {
    // 9:16 Vertical Safe Zone (x=110..900, y=200..1240, VO zone 1280..1650 100% clean)
    const sx = cfg.safeX;
    const sw = cfg.safeWidth;

    drawTagPill(ctx, script.tagPill, sx, 200, sw, true);

    const barW = 148 * (isStaticCover ? 1 : springEase(clamp(localT / 0.48, 0, 1)));
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, 276, Math.max(24, barW), 7);

    // Bold 84px left-aligned Hook headline
    const fontSize = script.hook.length > 88 ? 64 : script.hook.length > 62 ? 74 : 84;
    const lineHeight = Math.round(fontSize * 1.12);
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const hookLines = wrapText(ctx, script.hook, sw, 5);
    const afterHookY = drawKineticLines(ctx, hookLines, sx, 314, lineHeight, isStaticCover ? 2.0 : localT, {
      textColor: activeTheme.textOnDark,
      stabiloLineIndex: hookLines.length > 1 ? hookLines.length - 1 : 0,
      stabiloStartSec: 0.32,
      stabiloColor: rgbaFromHex(activeTheme.accent, 0.28),
      stabiloHeight: Math.round(fontSize * 0.82),
    });

    const cardY = Math.min(Math.max(afterHookY + 42, 820), 945);
    const cardH = Math.max(240, Math.min(290, 1240 - cardY));
    const cardSp = isStaticCover ? 1 : springEase(clamp((localT - 0.16) / 0.48, 0, 1));

    ctx.save();
    ctx.translate(0, (1 - cardSp) * 26);
    ctx.globalAlpha = isStaticCover ? 1 : clamp((localT - 0.1) * 4, 0, 1);

    // Borderless Dark Secondary Card
    roundedRectPath(ctx, sx, cardY, sw, cardH, 22);
    ctx.fillStyle = activeTheme.darkCard;
    ctx.fill();

    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx + 36, cardY + 32, 60, 5);

    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillStyle = activeTheme.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('INTI SOLUSI', sx + 36, cardY + 54);

    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const subLines = wrapText(ctx, script.konsep, sw - 72, 2);
    subLines.forEach((l, i) => ctx.fillText(l, sx + 36, cardY + 102 + i * 44));

    // Hook progress bar (100% full width on static Cover 4:5 export!)
    const progW = sw - 72;
    const progY = cardY + cardH - 34;
    roundedRectPath(ctx, sx + 36, progY, progW, 8, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundedRectPath(ctx, sx + 36, progY, Math.max(14, progW * progFrac), 8, 4);
    ctx.fillStyle = activeTheme.accent;
    ctx.fill();
    ctx.restore();
  } else {
    // 16:9 YouTube Widescreen Composition (1920x1080)
    const sx = cfg.safeX; // 120
    const leftW = 1040;
    const rightX = sx + leftW + 60;
    const rightW = cfg.safeMaxX - rightX; // 580

    drawTagPill(ctx, script.tagPill, sx, 118, leftW, true);

    const barW = 156 * (isStaticCover ? 1 : springEase(clamp(localT / 0.5, 0, 1)));
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, 200, Math.max(24, barW), 6);

    const fontSize = script.hook.length > 82 ? 64 : 74;
    const lineHeight = Math.round(fontSize * 1.16);
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const hookLines = wrapText(ctx, script.hook, leftW, 4);
    drawKineticLines(ctx, hookLines, sx, 240, lineHeight, isStaticCover ? 2.0 : localT, {
      textColor: activeTheme.textOnDark,
      stabiloLineIndex: hookLines.length > 1 ? hookLines.length - 1 : 0,
      stabiloStartSec: 0.35,
      stabiloColor: rgbaFromHex(activeTheme.accent, 0.28),
      stabiloHeight: Math.round(fontSize * 0.84),
    });

    // Right Editorial Brief Card
    const cardSp = isStaticCover ? 1 : springEase(clamp((localT - 0.18) / 0.5, 0, 1));
    ctx.save();
    ctx.translate((1 - cardSp) * 32, 0);
    ctx.globalAlpha = isStaticCover ? 1 : clamp((localT - 0.12) * 4, 0, 1);

    const cardY = 230;
    const cardH = 520;
    roundedRectPath(ctx, rightX, cardY, rightW, cardH, 24);
    ctx.fillStyle = activeTheme.darkCard;
    ctx.fill();

    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(rightX + 40, cardY + 42, 68, 5);

    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillStyle = activeTheme.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('INTI SOLUSI', rightX + 40, cardY + 68);

    ctx.font = '500 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const kLines = wrapText(ctx, script.konsep, rightW - 80, 5);
    kLines.forEach((l, i) => ctx.fillText(l, rightX + 40, cardY + 124 + i * 48));

    // Bottom progress bar (100% full width on static thumbnail)
    const progW = rightW - 80;
    const progY = cardY + cardH - 54;
    roundedRectPath(ctx, rightX + 40, progY, progW, 9, 4.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundedRectPath(ctx, rightX + 40, progY, Math.max(16, progW * progFrac), 9, 4.5);
    ctx.fillStyle = activeTheme.accent;
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  drawBrandWatermark(ctx, ratio, true);
}

/**
 * Chapter Divider (automatically inserted every 4-5 blocks for videos > 30s)
 */
function renderChapterDivider(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  seg: TimelineSegment,
  ratio: AspectRatioId,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';

  ctx.fillStyle = activeTheme.darkBg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  applyMicroCamera(ctx, W, H, localT / Math.max(0.1, segDur), -1);

  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const chNum = String(seg.chapterNumber ?? 2).padStart(2, '0');
  const title = seg.chapterTitle || `FASE ${chNum}`;

  const centerY = isWide ? 310 : 480;

  drawTagPill(ctx, script.tagPill, sx, centerY - 120, sw, true);

  // Giant Chapter Number
  const numSp = springEase(clamp(localT / 0.42, 0, 1));
  ctx.save();
  ctx.globalAlpha = clamp(localT * 4, 0, 1);
  ctx.font = `700 ${isWide ? 148 : 132}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = activeTheme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`BAB ${chNum}`, sx, centerY + (1 - numSp) * 28);

  // Accent horizontal divider
  ctx.fillRect(sx, centerY + (isWide ? 168 : 154), Math.min(sw, 420) * numSp, 6);

  ctx.font = `700 ${isWide ? 54 : 48}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = activeTheme.textOnDark;
  const tLines = wrapText(ctx, title, sw, 2);
  drawKineticLines(ctx, tLines, sx, centerY + (isWide ? 200 : 186), isWide ? 66 : 60, localT - 0.08, {
    textColor: activeTheme.textOnDark,
  });
  ctx.restore();

  ctx.restore();
  drawBrandWatermark(ctx, ratio, true);
}

/**
 * Shared Warm Editorial Paper Header for Body Edukasi
 */
function renderBodyHeader(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  timeSec: number,
  blockIdx: number
): number {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  const totalBlocks = script.blocks.length;
  const counterText = `${String(blockIdx + 1).padStart(2, '0')} / ${String(totalBlocks).padStart(2, '0')}`;

  if (!isWide) {
    // Compact top header so main mid-zone cards begin boldly at y=260..285 and command down to y=1240
    drawTagPill(ctx, script.tagPill, sx, 92, sw - 150, false);

    ctx.font = '700 23px "JetBrains Mono", monospace';
    ctx.fillStyle = activeTheme.mutedInk;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(counterText, sx + sw, 116);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const kSize = script.konsep.length > 76 ? 34 : 38;
    ctx.font = `700 ${kSize}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = activeTheme.ink;
    const kLines = wrapText(ctx, script.konsep, sw, 2);
    kLines.forEach((l, i) => ctx.fillText(l, sx, 156 + i * Math.round(kSize * 1.15)));

    const ruleY = 156 + kLines.length * Math.round(kSize * 1.15) + 14;
    ctx.fillStyle = activeTheme.inactiveCard;
    ctx.fillRect(sx, ruleY, sw, 5);
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, ruleY, sw * clamp(timeSec / plan.totalDurationSec, 0, 1), 5);

    return Math.min(ruleY + 18, 286);
  } else {
    // 16:9 Compact Editorial Top Header (leaves watermark clear at top-right!)
    drawTagPill(ctx, script.tagPill, sx, 48, 420, false);

    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = activeTheme.mutedInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BAGIAN ${counterText}`, sx + 440, 71);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 34px "Space Grotesk", sans-serif';
    ctx.fillStyle = activeTheme.ink;
    const kLines = wrapText(ctx, script.konsep, sw - 260, 1);
    if (kLines[0]) ctx.fillText(kLines[0], sx, 112);

    const ruleY = 166;
    ctx.fillStyle = activeTheme.inactiveCard;
    ctx.fillRect(sx, ruleY, sw, 4);
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, ruleY, sw * clamp(timeSec / plan.totalDurationSec, 0, 1), 4);

    return 194;
  }
}

/**
 * Block Renderer 1: Regular Step Card (with Active Focus Dimming + Pin-Dot + Stabilo + Tilted -2° Badge)
 */
function renderStepBlock(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  blockIdx: number,
  ratio: AspectRatioId,
  startY: number,
  localT: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const sp = springEase(clamp(localT / 0.44, 0, 1));

  // Window of up to 3 surrounding blocks for Active Focus Dimming context
  const windowStart = Math.max(0, Math.min(blockIdx - 1, script.blocks.length - 3));
  const contextBlocks = script.blocks.slice(windowStart, windowStart + 3);

  if (!isWide) {
    const rowH = 126;
    const rowGap = 15;
    contextBlocks.forEach((b, i) => {
      const realIdx = windowStart + i;
      const isActive = realIdx === blockIdx;
      const ry = startY + i * (rowH + rowGap);

      roundedRectPath(ctx, sx, ry, sw, rowH, 16);
      ctx.fillStyle = isActive ? BRAND_COLORS.white : BRAND_COLORS.inactiveCard;
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = BRAND_COLORS.gold;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      roundedRectPath(ctx, sx + 22, ry + 31, 62, 62, 12);
      ctx.fillStyle = isActive ? BRAND_COLORS.ink : '#dad3c4';
      ctx.fill();

      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.fillStyle = isActive ? BRAND_COLORS.gold : 'rgba(10,15,30,0.42)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(realIdx + 1).padStart(2, '0'), sx + 53, ry + 63);

      ctx.font = `${isActive ? 700 : 500} 26px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = isActive ? BRAND_COLORS.ink : 'rgba(10,15,30,0.4)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const label = b.kind === 'vs' ? `${b.primary} → ${b.secondary}` : b.primary;
      const lines = wrapText(ctx, label, sw - 124, 2);
      lines.forEach((l, li) => ctx.fillText(l, sx + 104, ry + (lines.length === 1 ? 48 : 28) + li * 34));
    });

    // Vertical Pin-Dot Stem to Large Spotlight Card (strictly ending <= 1245!)
    const listBottom = startY + contextBlocks.length * rowH + Math.max(0, contextBlocks.length - 1) * rowGap;
    const stemH = 74;
    const cardY = listBottom + stemH;
    const cardH = Math.max(250, 1245 - cardY);
    const pinX = sx + 53;

    ctx.strokeStyle = BRAND_COLORS.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pinX, listBottom + 8);
    ctx.lineTo(pinX, cardY - 8);
    ctx.stroke();

    for (const py of [listBottom, cardY]) {
      ctx.beginPath();
      ctx.arc(pinX, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = BRAND_COLORS.gold;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pinX, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = BRAND_COLORS.white;
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, (1 - sp) * 20);
    drawThemedCard(ctx, sx, cardY, sw, cardH, 22, BRAND_COLORS.white, BRAND_COLORS.gold, 3.5);

    drawTiltedPaperBadge(ctx, `LANGKAH 0${blockIdx + 1}`, sx + 34, cardY - 20, localT, 'gold');

    ctx.font = '700 38px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const focusLines = wrapText(ctx, block.primary, sw - 72, 4);
    drawKineticLines(ctx, focusLines, sx + 36, cardY + 52, 50, localT, {
      textColor: BRAND_COLORS.ink,
      stabiloLineIndex: 0,
      stabiloStartSec: 0.28,
    });
    ctx.restore();
  } else {
    // 16:9 Two-Column Spotlight Layout (Left: Step Context List | Right: Main Focus Card)
    const leftW = 540;
    const rightX = sx + leftW + 44;
    const rightW = sw - leftW - 44;
    const stageH = 620;

    contextBlocks.forEach((b, i) => {
      const realIdx = windowStart + i;
      const isActive = realIdx === blockIdx;
      const ry = startY + i * 198;
      const rh = 178;

      roundedRectPath(ctx, sx, ry, leftW, rh, 18);
      ctx.fillStyle = isActive ? BRAND_COLORS.white : BRAND_COLORS.inactiveCard;
      ctx.fill();
      if (isActive) {
        ctx.strokeStyle = BRAND_COLORS.gold;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillStyle = isActive ? BRAND_COLORS.gold : BRAND_COLORS.mutedInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`POIN ${String(realIdx + 1).padStart(2, '0')}`, sx + 28, ry + 24);

      ctx.font = `${isActive ? 700 : 500} 25px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = isActive ? BRAND_COLORS.ink : 'rgba(10,15,30,0.44)';
      const lines = wrapText(ctx, b.primary, leftW - 56, 3);
      lines.forEach((l, li) => ctx.fillText(l, sx + 28, ry + 62 + li * 34));
    });

    // Right Hero Spotlight Card
    ctx.save();
    ctx.translate((1 - sp) * 24, 0);
    drawThemedCard(ctx, rightX, startY, rightW, stageH, 24, BRAND_COLORS.white, BRAND_COLORS.gold, 4);

    drawTiltedPaperBadge(ctx, `FOKUS UTAMA · 0${blockIdx + 1}`, rightX + 42, startY - 20, localT, 'gold');

    ctx.font = '700 54px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const mainLines = wrapText(ctx, block.primary, rightW - 96, 6);
    drawKineticLines(ctx, mainLines, rightX + 48, startY + 72, 68, localT, {
      textColor: BRAND_COLORS.ink,
      stabiloLineIndex: 0,
      stabiloStartSec: 0.28,
    });
    ctx.restore();
  }
}

/**
 * Block Renderer 2: PROMPT: Dark Terminal Card + Character Typewriter + Matte Gold [variabel] Highlight
 */
function renderPromptBlock(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const sp = springEase(clamp(localT / 0.42, 0, 1));

  const cardH = isWide ? 620 : Math.min(820, 1240 - startY);
  const cardY = startY + (isWide ? 14 : 26);

  ctx.save();
  ctx.translate(0, (1 - sp) * 26);

  // Dark terminal shell (#0a0f1e)
  roundedRectPath(ctx, sx, cardY, sw, cardH, 22);
  ctx.fillStyle = BRAND_COLORS.navy;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Terminal top bar (#131a2e) — geometric 3-square indicators only (zero living creatures)
  roundedRectPath(ctx, sx, cardY, sw, 72, 22);
  ctx.fillStyle = BRAND_COLORS.navyCard;
  ctx.fill();
  ctx.fillRect(sx, cardY + 52, sw, 20);

  const sqColors = [BRAND_COLORS.gold, '#3d4866', '#28324c'];
  sqColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(sx + 32 + i * 24, cardY + 29, 13, 13);
  });

  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CONTOH PERINTAH SIAP SALIN', sx + 116, cardY + 36);

  // Tilted -2 deg paper badge
  drawTiltedPaperBadge(ctx, 'PROMPT SIAP PAKAI', sx + sw - 265, cardY - 22, localT, 'gold');

  // Typing progress across ~72% of block duration
  const typingDur = Math.min(segDur * 0.72, 2.8);
  const typeFrac = clamp((localT - 0.18) / Math.max(0.4, typingDur), 0, 1);
  const visibleChars = Math.floor(block.primary.length * typeFrac);
  const showCursor = typeFrac < 1 || Math.floor(localT * 3) % 2 === 0;

  // Prompt prefix chevron
  ctx.font = `700 ${isWide ? 36 : 32}px "JetBrains Mono", monospace`;
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.textBaseline = 'top';
  ctx.fillText('$', sx + 38, cardY + 116);

  drawPromptTypewriter(
    ctx,
    block.primary,
    sx + 80,
    cardY + 116,
    sw - 120,
    isWide ? 56 : 52,
    isWide ? 34 : 30,
    visibleChars,
    showCursor
  );

  // Bottom variable legend inside terminal
  const footY = cardY + cardH - 66;
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(sx + 36, footY - 16, sw - 72, 2);

  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('[variabel emas] = ganti sesuai kebutuhan kerjamu', sx + 36, footY);

  ctx.restore();
}

/**
 * Block Renderer 3: VS: Split Screen (Left dims + crimson strikethrough | Right matte gold frame + -7° stamp)
 */
function renderVsBlock(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  const strikeTime = Math.min(segDur * 0.44, 1.35);
  const isSwitched = localT >= strikeTime;
  const switchProg = isSwitched ? easeOutQuart((localT - strikeTime) / 0.4) : 0;

  const gap = isWide ? 36 : 24;
  const colW = (sw - gap) / 2;
  const cardH = isWide ? 610 : Math.min(760, 1230 - startY - 30);
  const cardY = startY + 24;

  // LEFT CARD: ✕ CARA LAMA
  ctx.save();
  roundedRectPath(ctx, sx, cardY, colW, cardH, 20);
  ctx.fillStyle = isSwitched ? BRAND_COLORS.inactiveCard : BRAND_COLORS.white;
  ctx.fill();

  ctx.globalAlpha = 1 - 0.56 * switchProg;
  roundedRectPath(ctx, sx + 26, cardY + 28, colW - 52, 52, 10);
  ctx.fillStyle = 'rgba(232, 76, 76, 0.14)';
  ctx.fill();

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.crimson;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('✕ CARA LAMA', sx + 44, cardY + 55);

  const textSize = isWide ? 36 : 30;
  ctx.font = `600 ${textSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.textBaseline = 'top';
  const leftLines = wrapText(ctx, block.primary, colW - 56, 8);
  leftLines.forEach((l, i) => ctx.fillText(l, sx + 28, cardY + 114 + i * Math.round(textSize * 1.38)));
  ctx.restore();

  // Animated Crimson Strikethrough across Left Card
  if (switchProg > 0.01) {
    ctx.save();
    ctx.strokeStyle = BRAND_COLORS.crimson;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    const x1 = sx + 28;
    const y1 = cardY + 132;
    const x2 = sx + colW - 28;
    const y2 = cardY + cardH - 86;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + (x2 - x1) * switchProg, y1 + (y2 - y1) * switchProg);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx + 36, cardY + 54);
    ctx.lineTo(sx + 36 + (colW - 72) * switchProg, cardY + 54);
    ctx.stroke();
    ctx.restore();
  }

  // RIGHT CARD: ✓ POLA LBP
  const rightX = sx + colW + gap;
  ctx.save();
  roundedRectPath(ctx, rightX, cardY, colW, cardH, 20);
  ctx.fillStyle = isSwitched ? BRAND_COLORS.white : '#f0ece2';
  ctx.fill();

  if (switchProg > 0.01) {
    ctx.strokeStyle = BRAND_COLORS.gold;
    ctx.lineWidth = 5 * switchProg;
    ctx.stroke();
  }

  ctx.globalAlpha = isSwitched ? 1 : 0.72;
  roundedRectPath(ctx, rightX + 26, cardY + 28, colW - 52, 52, 10);
  ctx.fillStyle = isSwitched ? BRAND_COLORS.emerald : 'rgba(30, 130, 92, 0.14)';
  ctx.fill();

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = isSwitched ? BRAND_COLORS.white : BRAND_COLORS.emerald;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓ POLA LBP', rightX + 44, cardY + 55);

  ctx.font = `600 ${textSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  const rightLines = wrapText(ctx, block.secondary || '', colW - 56, 8);
  drawKineticLines(ctx, rightLines, rightX + 28, cardY + 114, Math.round(textSize * 1.38), localT, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: isSwitched ? 0 : -1,
    stabiloStartSec: strikeTime,
  });
  ctx.restore();

  // Tilted -2 deg paper badge & -7 deg stamp locking onto right card
  drawTiltedPaperBadge(ctx, 'PERBANDINGAN', sx + 20, cardY - 22, localT, 'navy');
  if (isSwitched) {
    drawTiltedStamp(
      ctx,
      '✓ POLA LBP',
      rightX + colW - 148,
      cardY + cardH - 68,
      localT - strikeTime,
      BRAND_COLORS.emerald
    );
  }
}

/**
 * Block Renderer 4: ANGKA: 96% | LEBIH RELEVAN (Hero 92px + Progress Bar + -2° Badge + -7° Stamp)
 */
function renderAngkaBlock(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  const rawMetric = (block.primary || '96%').trim().toUpperCase();
  const labelText = (block.secondary || 'LEBIH RELEVAN').trim().toUpperCase();
  const numVal = parseFloat(rawMetric.replace(/[^0-9.]/g, ''));
  const suffix = rawMetric.replace(/[0-9.]/g, '');
  const hasDecimal = rawMetric.includes('.');
  const targetPct = Number.isFinite(numVal)
    ? rawMetric.includes('%')
      ? clamp(numVal, 12, 100)
      : clamp(numVal * 26, 35, 96)
    : 96;

  const countProg = easeOutCubic(clamp(localT / 0.85, 0, 1));
  const animatedDisplay = Number.isFinite(numVal)
    ? `${hasDecimal ? (numVal * countProg).toFixed(1) : Math.round(numVal * countProg)}${suffix}`
    : rawMetric;

  const stampTime = Math.min(segDur * 0.42, 1.1);
  const cardY = startY + 26;
  const cardH = isWide ? 600 : Math.min(720, 1235 - cardY);
  const sp = springEase(clamp(localT / 0.42, 0, 1));

  ctx.save();
  ctx.translate(0, (1 - sp) * 24);

  roundedRectPath(ctx, sx, cardY, sw, cardH, 24);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawTiltedPaperBadge(ctx, 'BUKTI TERUKUR', sx + 36, cardY - 22, localT, 'gold');

  // Hero 92px (on 9:16) / 118px (on 16:9) Space Grotesk Bold number
  const heroSize = isWide ? 118 : 92;
  ctx.font = `700 ${heroSize}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(animatedDisplay, sx + 44, cardY + 62);

  // Label with gold stabilo sweep
  const labelY = cardY + (isWide ? 210 : 186);
  ctx.font = `700 ${isWide ? 44 : 38}px "Space Grotesk", sans-serif`;
  const lblLines = wrapText(ctx, labelText, sw - 88, 2);
  drawKineticLines(ctx, lblLines, sx + 44, labelY, isWide ? 56 : 48, localT - 0.1, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.35,
  });

  // Progress Bar Gauge
  const barY = cardY + cardH - (isWide ? 185 : 196);
  const barW = sw - 88;
  const barH = 34;

  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.mutedInk;
  ctx.fillText(`SKALA CAPAIAN · ${Math.round(targetPct * countProg)}%`, sx + 44, barY - 36);

  roundedRectPath(ctx, sx + 44, barY, barW, barH, 10);
  ctx.fillStyle = BRAND_COLORS.inactiveCard;
  ctx.fill();

  const fillW = Math.max(24, barW * (targetPct / 100) * countProg);
  roundedRectPath(ctx, sx + 44, barY, fillW, barH, 10);
  ctx.fillStyle = localT >= stampTime ? BRAND_COLORS.emerald : BRAND_COLORS.gold;
  ctx.fill();

  // Ticks
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillStyle = BRAND_COLORS.mutedInk;
  ['0%', '25%', '50%', '75%', '100%'].forEach((tk, idx) => {
    const tx = sx + 44 + (barW * idx) / 4;
    ctx.textAlign = idx === 0 ? 'left' : idx === 4 ? 'right' : 'center';
    ctx.fillText(tk, tx, barY + 48);
  });

  // -7 deg Stamp
  if (localT >= stampTime) {
    drawTiltedStamp(
      ctx,
      'TERVERIFIKASI',
      sx + sw - 165,
      cardY + 115,
      localT - stampTime,
      BRAND_COLORS.emerald
    );
  }

  ctx.restore();
}

/**
 * Block Renderer 5: HENING: 0.35s True-Silence Drop suspense beat -> Climax slam with Stabilo + -7° Stamp
 */
function renderHeningBlock(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const dropSec = VIDEO_SPEC.heningDropSec; // 0.35s

  const cardY = startY + 26;
  const cardH = isWide ? 600 : Math.min(720, 1235 - cardY);

  if (localT < dropSec) {
    // Visual suspense during the 0.35s True-Silence Drop (clean hairline only, no technical label)
    const waitFrac = clamp(localT / dropSec, 0, 1);
    roundedRectPath(ctx, sx, cardY, sw, cardH, 24);
    ctx.fillStyle = activeTheme.inactiveCard;
    ctx.fill();

    // Minimal expanding horizontal line building tension
    const lineW = 240 * waitFrac;
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx + (sw - lineW) / 2, cardY + cardH / 2 - 3, lineW, 6);
    return;
  }

  // Post-silence climax reveal with spring slam!
  const revealT = localT - dropSec;
  const sp = springEase(clamp(revealT / 0.36, 0, 1));
  const scale = 0.94 + 0.06 * sp;

  ctx.save();
  ctx.translate(sx + sw / 2, cardY + cardH / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(sx + sw / 2), -(cardY + cardH / 2));

  roundedRectPath(ctx, sx, cardY, sw, cardH, 24);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 5;
  ctx.stroke();

  drawTiltedPaperBadge(ctx, 'POIN KLIMAKS', sx + 40, cardY - 22, revealT, 'navy');

  // Gold quote rule
  ctx.fillStyle = BRAND_COLORS.gold;
  ctx.fillRect(sx + 48, cardY + 74, 96 * sp, 7);

  const fontSize = isWide ? 60 : block.primary.length > 74 ? 46 : 54;
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, block.primary, sw - 96, 5);
  drawKineticLines(ctx, lines, sx + 48, cardY + 114, Math.round(fontSize * 1.24), revealT, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: lines.length - 1,
    stabiloStartSec: 0.14,
    stabiloColor: 'rgba(201, 168, 76, 0.42)',
  });

  drawTiltedStamp(
    ctx,
    'CATAT INI',
    sx + sw - 148,
    cardY + cardH - 76,
    revealT - 0.18,
    BRAND_COLORS.gold
  );

  ctx.restore();
}

/**
 * Archetype A: Myth-Busting & Gauge (92px hero metric + status badge + animated progress bar)
 */
function renderArchetypeAStep(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  blockIdx: number,
  totalBlocks: number,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const sp = springEase(clamp(localT / 0.45, 0, 1));
  const pctTarget = Math.min(98, 62 + Math.round(((blockIdx + 1) / Math.max(1, totalBlocks)) * 34));
  const gaugeProg = easeOutQuart(clamp(localT / Math.min(1.1, segDur * 0.55), 0, 1));
  const cardH = isWide ? 600 : 860;

  ctx.save();
  ctx.translate(0, (1 - sp) * 24);
  roundedRectPath(ctx, sx, startY, sw, cardH, 24);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawTiltedPaperBadge(ctx, `ARCHETYPE A · POIN 0${blockIdx + 1}`, sx + 38, startY - 20, localT, 'gold');

  const shownPct = Math.round(pctTarget * gaugeProg);
  ctx.font = '700 92px "Space Grotesk", sans-serif';
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${shownPct}%`, sx + 42, startY + 56);

  const statusText = 'TERVERIFIKASI · POLA LBP';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  const badgeW = ctx.measureText(statusText).width + 36;
  const badgeX = isWide ? sx + 320 : sx + 42;
  const badgeY = isWide ? startY + 86 : startY + 174;
  roundedRectPath(ctx, badgeX, badgeY, badgeW, 44, 8);
  ctx.fillStyle = 'rgba(30, 130, 92, 0.14)';
  ctx.fill();
  ctx.fillStyle = BRAND_COLORS.emerald;
  ctx.textBaseline = 'middle';
  ctx.fillText(statusText, badgeX + 18, badgeY + 23);

  const barY = isWide ? startY + 190 : startY + 252;
  const barW = sw - 84;
  roundedRectPath(ctx, sx + 42, barY, barW, 24, 12);
  ctx.fillStyle = BRAND_COLORS.inactiveCard;
  ctx.fill();
  roundedRectPath(ctx, sx + 42, barY, Math.max(24, barW * (pctTarget / 100) * gaugeProg), 24, 12);
  ctx.fillStyle = BRAND_COLORS.emerald;
  ctx.fill();

  ctx.font = `700 ${isWide ? 44 : 40}px "Space Grotesk", sans-serif`;
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, block.primary, sw - 84, 4);
  drawKineticLines(ctx, lines, sx + 42, barY + 62, isWide ? 58 : 54, localT, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.25,
  });

  if (localT > 0.5) {
    drawTiltedStamp(ctx, 'FAKTA TERUJI', sx + sw - 170, startY + cardH - 86, localT - 0.5, BRAND_COLORS.emerald);
  }
  ctx.restore();
}

/**
 * Archetype B: Data & Speed Proof ("SEBELUM · POLOS & ACAK (1X)" -> "SESUDAH · TERSTRUKTUR (3X)" + 4-level bars)
 */
function renderArchetypeBStep(
  ctx: CanvasRenderingContext2D,
  block: ScriptBlock,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const sp = springEase(clamp(localT / 0.42, 0, 1));
  const switched = localT >= Math.min(1.15, segDur * 0.42);
  const cardH = isWide ? 600 : 860;

  ctx.save();
  ctx.translate(0, (1 - sp) * 20);
  roundedRectPath(ctx, sx, startY, sw, cardH, 24);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = switched ? BRAND_COLORS.emerald : BRAND_COLORS.gold;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawTiltedPaperBadge(
    ctx,
    switched ? 'SESUDAH · TERSTRUKTUR (3X)' : 'SEBELUM · POLOS & ACAK (1X)',
    sx + 38,
    startY - 20,
    localT,
    switched ? 'emerald' : 'navy'
  );

  ctx.font = '700 84px "Space Grotesk", sans-serif';
  ctx.fillStyle = switched ? BRAND_COLORS.emerald : BRAND_COLORS.mutedInk;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(switched ? '3X' : '1X', sx + 42, startY + 52);

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = switched ? BRAND_COLORS.ink : BRAND_COLORS.mutedInk;
  ctx.fillText(
    switched ? 'SESUDAH · TERSTRUKTUR (3X)' : 'SEBELUM · POLOS & ACAK (1X)',
    sx + 188,
    startY + 86
  );

  const chartX = sx + 42;
  const chartY = startY + 178;
  const chartW = sw - 84;
  const chartH = isWide ? 185 : 240;
  const tiers = [0.28, 0.52, 0.76, 1.0];
  const barGap = 24;
  const barW = (chartW - barGap * 3) / 4;

  tiers.forEach((ratioVal, idx) => {
    const anim = easeOutQuart(clamp((localT - idx * 0.12) / 0.55, 0, 1));
    const activeVal = switched ? ratioVal : Math.min(0.32, ratioVal * 0.45);
    const bh = Math.max(18, chartH * activeVal * anim);
    const bx = chartX + idx * (barW + barGap);
    const by = chartY + (chartH - bh);

    roundedRectPath(ctx, bx, chartY, barW, chartH, 12);
    ctx.fillStyle = BRAND_COLORS.inactiveCard;
    ctx.fill();

    roundedRectPath(ctx, bx, by, barW, bh, 12);
    ctx.fillStyle = switched
      ? idx === 3
        ? BRAND_COLORS.emerald
        : BRAND_COLORS.gold
      : '#b9b1a0';
    ctx.fill();

    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillStyle = BRAND_COLORS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(`T${idx + 1}`, bx + barW / 2, chartY + chartH + 16);
  });

  ctx.textAlign = 'left';
  ctx.font = '700 36px "Space Grotesk", sans-serif';
  const lines = wrapText(ctx, block.primary, sw - 84, 3);
  drawKineticLines(ctx, lines, sx + 42, chartY + chartH + 66, 48, localT, {
    textColor: BRAND_COLORS.ink,
    stabiloLineIndex: 0,
    stabiloStartSec: 0.35,
  });

  ctx.restore();
}

/**
 * Archetype C: Before vs After Split (Left "✕ CARA LAMA" dims + crimson strike | Right "✓ POLA LBP" gold frame)
 */
function renderArchetypeCStep(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  block: ScriptBlock,
  blockIdx: number,
  ratio: AspectRatioId,
  startY: number,
  localT: number,
  segDur: number
): void {
  const syntheticVs: ScriptBlock = {
    id: `${block.id}-arch-c`,
    kind: 'vs',
    rawLine: block.rawLine,
    primary:
      blockIdx === 0
        ? 'Prompt acak tanpa urutan konteks & batasan hasil'
        : `Mengabaikan: ${script.konsep.slice(0, 64)}`,
    secondary: block.primary,
  };
  renderVsBlock(ctx, syntheticVs, ratio, startY, localT, segDur);
}

function renderBodyBlockScene(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  plan: TimelinePlan,
  seg: TimelineSegment,
  ratio: AspectRatioId,
  timeSec: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;

  // Flat Editorial Paper background
  ctx.fillStyle = activeTheme.paperBg;
  ctx.fillRect(0, 0, W, H);

  const localT = Math.max(0, timeSec - seg.startSec);
  const segDur = Math.max(0.1, seg.endSec - seg.startSec);
  const blockIdx = seg.blockIndex ?? 0;
  const block = seg.block ?? script.blocks[0];

  ctx.save();
  applyMicroCamera(ctx, W, H, localT / segDur, blockIdx % 2 === 0 ? 1 : -1);

  const stageTop = renderBodyHeader(ctx, script, plan, ratio, timeSec, blockIdx);

  if (block) {
    const componentId =
      seg.motionComponent ??
      resolveMotionAndFoley(block, blockIdx, script.archetype ?? 'AUTO').motionComponent;
    renderLbpMotionComponent(
      ctx,
      componentId,
      script,
      seg,
      block,
      blockIdx,
      ratio,
      stageTop,
      localT,
      segDur,
      activeTheme
    );
  }

  ctx.restore();
  drawBrandWatermark(ctx, ratio, false);
}

/**
 * Attached Dark Brand Outro:
 * CTA text & pill button "CEK CAPTION / KOMENTAR" ride directly inside the rising dark curtain (zero dead frame),
 * then flip emerald green "✓ CEK CAPTION / KOMENTAR" with expanding concentric ripple rings!
 */
function renderOutroScene(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  ratio: AspectRatioId,
  localT: number
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  ctx.fillStyle = activeTheme.darkBg;
  ctx.fillRect(0, 0, W, H);

  const isActivated = localT >= 0.4;
  const rippleT = isActivated ? clamp((localT - 0.4) / 0.85, 0, 1) : 0;

  if (!isWide) {
    drawTagPill(ctx, script.tagPill, sx, 210, sw, true);
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, 288, 140, 7);

    const fontSize = script.cta.length > 80 ? 54 : 66;
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const ctaLines = wrapText(ctx, script.cta, sw, 4);
    const afterY = drawKineticLines(ctx, ctaLines, sx, 326, Math.round(fontSize * 1.16), localT, {
      textColor: activeTheme.textOnDark,
    });

    // Borderless compact recap card
    const recapY = Math.min(Math.max(afterY + 38, 690), 800);
    roundedRectPath(ctx, sx, recapY, sw, 190, 22);
    ctx.fillStyle = activeTheme.darkCard;
    ctx.fill();

    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillStyle = activeTheme.accent;
    ctx.fillText('RINGKASAN AKSI · SIMPAN VIDEO INI', sx + 36, recapY + 32);

    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const hookLines = wrapText(ctx, script.hook, sw - 72, 2);
    hookLines.forEach((l, i) => ctx.fillText(l, sx + 36, recapY + 76 + i * 42));

    // Pill CTA Button ("CEK CAPTION / KOMENTAR" -> Emerald #1e825c with ripple)
    const btnX = sx;
    const btnY = Math.min(recapY + 240, 1105);
    const btnW = sw;
    const btnH = 118;
    drawOutroPillButton(ctx, btnX, btnY, btnW, btnH, isActivated, localT - 0.4, rippleT);
  } else {
    // 16:9 Widescreen Outro
    drawTagPill(ctx, script.tagPill, sx, 130, 560, true);
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(sx, 212, 150, 6);

    ctx.font = '700 66px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const ctaLines = wrapText(ctx, script.cta, 1280, 3);
    const afterY = drawKineticLines(ctx, ctaLines, sx, 252, 78, localT, {
      textColor: activeTheme.textOnDark,
    });

    const btnY = Math.min(Math.max(afterY + 64, 570), 690);
    drawOutroPillButton(ctx, sx, btnY, 740, 114, isActivated, localT - 0.4, rippleT);
  }

  drawBrandWatermark(ctx, ratio, true);
}

function drawOutroPillButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isActivated: boolean,
  actT: number,
  rippleT: number
): void {
  const localT = actT + 0.4;

  // Concentric ripple rings on activation + gentle continuous breathing halo (Anti-Diam)
  if (isActivated) {
    for (let ring = 0; ring < 2; ring++) {
      const rPhase = clamp((actT - ring * 0.14) / 0.72, 0, 1);
      if (rPhase > 0 && rPhase < 1) {
        const expand = easeOutQuart(rPhase) * 60;
        const alpha = (1 - rPhase) * 0.65;
        ctx.save();
        roundedRectPath(
          ctx,
          x - expand,
          y - expand * 0.5,
          w + expand * 2,
          h + expand,
          (h + expand) / 2
        );
        ctx.strokeStyle = `rgba(30, 130, 92, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(2, 6 * (1 - rPhase));
        ctx.stroke();
        ctx.restore();
      }
    }

    if (rippleT >= 1) {
      const breath = 0.5 + 0.5 * Math.sin(actT * 4.2);
      const pad = 6 + breath * 8;
      ctx.save();
      roundedRectPath(ctx, x - pad, y - pad * 0.5, w + pad * 2, h + pad, (h + pad) / 2);
      ctx.strokeStyle = `rgba(30, 130, 92, ${(0.2 + breath * 0.25).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  const sp = isActivated ? springEase(clamp(actT / 0.32, 0, 1)) : 1;
  const scale = isActivated ? 0.96 + 0.04 * sp : 1;

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);

  roundedRectPath(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = isActivated ? activeTheme.emerald : activeTheme.accent;
  ctx.fill();

  ctx.font = '700 31px "Space Grotesk", sans-serif';
  ctx.fillStyle = isActivated ? BRAND_COLORS.white : activeTheme.accentTextOnAccent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isActivated ? '✓ CEK CAPTION / KOMENTAR' : 'CEK CAPTION / KOMENTAR', 0, 2);
  ctx.restore();

  // Geometric vector cursor approaches right edge, taps, and vanishes BEFORE t=0.40s emerald flip
  if (localT >= 0.05 && localT < 0.37) {
    const approach = easeOutCubic(clamp((localT - 0.05) / 0.2, 0, 1));
    const px = x + w - 34 + (1 - approach) * 90;
    const py = y + h * 0.62 + (1 - approach) * 60;
    const alpha = localT > 0.27 ? 1 - clamp((localT - 0.27) / 0.09, 0, 1) : clamp(localT * 5, 0, 1);
    const clickScale = localT >= 0.22 && localT <= 0.3 ? 0.86 : 1;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(clickScale, clickScale);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 32);
    ctx.lineTo(8, 24);
    ctx.lineTo(15, 37);
    ctx.lineTo(20, 34);
    ctx.lineTo(13, 21);
    ctx.lineTo(24, 21);
    ctx.closePath();
    ctx.fillStyle = BRAND_COLORS.white;
    ctx.fill();
    ctx.strokeStyle = BRAND_COLORS.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

function renderSafeZoneOverlay(ctx: CanvasRenderingContext2D, ratio: AspectRatioId): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;

  ctx.save();
  ctx.fillStyle = 'rgba(232, 76, 76, 0.14)';
  ctx.fillRect(0, 0, cfg.safeX, H);
  ctx.fillRect(cfg.safeMaxX, 0, W - cfg.safeMaxX, H);

  ctx.fillStyle = 'rgba(201, 168, 76, 0.16)';
  ctx.fillRect(cfg.safeX, cfg.voSafeTop, cfg.safeWidth, cfg.voSafeBottom - cfg.voSafeTop);

  ctx.strokeStyle = 'rgba(201, 168, 76, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.strokeRect(cfg.safeX, cfg.voSafeTop, cfg.safeWidth, cfg.voSafeBottom - cfg.voSafeTop);
  ctx.strokeRect(cfg.safeX, 0, cfg.safeWidth, H);
  ctx.setLineDash([]);

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#c9a84c';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `ZONA KOSONG SUBTITLE VO (y=${cfg.voSafeTop}..${cfg.voSafeBottom})`,
    cfg.safeX + 20,
    cfg.voSafeTop + 20
  );
  ctx.fillText(
    ratio === '9:16'
      ? 'SAFE X: 110..900 · KANAN 180px KOSONG · FOOTER y=1760'
      : 'SAFE 16:9: x=120..1800 · WATERMARK POJOK KANAN ATAS (BUKAN KANAN BAWAH)',
    cfg.safeX + 20,
    24
  );
  ctx.restore();
}

/**
 * Master v2 Dual-Ratio Frame Renderer (9:16 1080x1920 or 16:9 1920x1080, 15s to 300s).
 */
export function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  timeSec: number,
  options?: { showSafeZone?: boolean; brandTheme?: ResolvedBrandTheme; isStaticCover?: boolean }
): void {
  activeTheme = options?.brandTheme ?? resolveBrandTheme();
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const safeInput = Number.isFinite(timeSec) ? timeSec : 0;
  const t = clamp(safeInput, 0, Math.max(0.1, plan.totalDurationSec));

  // Locate active segment
  let segIdx = plan.segments.findIndex((s) => t >= s.startSec && t < s.endSec);
  if (segIdx < 0) segIdx = plan.segments.length - 1;
  const seg = plan.segments[segIdx];
  const prevSeg = segIdx > 0 ? plan.segments[segIdx - 1] : null;
  const nextSeg = segIdx < plan.segments.length - 1 ? plan.segments[segIdx + 1] : null;

  ctx.save();

  if (seg.kind === 'hook') {
    renderHookScene(ctx, script, ratio, t - seg.startSec, seg.endSec - seg.startSec, Boolean(options?.isStaticCover));
  } else if (seg.kind === 'wipe_in') {
    // Accent-Edge Curtain Wipe: Hook underneath, Body rising with 8px accent top edge
    const hookSeg = plan.segments[0];
    renderHookScene(ctx, script, ratio, hookSeg.endSec, hookSeg.endSec);

    const wipeProg = easeInOutCubic((t - seg.startSec) / Math.max(0.05, seg.endSec - seg.startSec));
    const curtainY = Math.round(H * (1 - wipeProg));

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, curtainY, W, H - curtainY);
    ctx.clip();
    if (nextSeg && nextSeg.kind === 'block') {
      renderBodyBlockScene(ctx, script, plan, nextSeg, ratio, nextSeg.startSec);
    }
    ctx.restore();

    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(0, curtainY, W, 8);
  } else if (seg.kind === 'chapter') {
    const localT = t - seg.startSec;
    const segDur = Math.max(0.2, seg.endSec - seg.startSec);
    const inDur = 0.28;
    const outDur = 0.28;

    if (localT < inDur && prevSeg && prevSeg.kind === 'block') {
      renderBodyBlockScene(ctx, script, plan, prevSeg, ratio, prevSeg.endSec);
      const prog = easeInOutCubic(localT / inDur);
      const cy = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy, W, H - cy);
      ctx.clip();
      ctx.translate(0, cy);
      renderChapterDivider(ctx, script, seg, ratio, localT, segDur);
      ctx.restore();

      ctx.fillStyle = activeTheme.accent;
      ctx.fillRect(0, cy, W, 8);
    } else if (localT > segDur - outDur && nextSeg && nextSeg.kind === 'block') {
      renderChapterDivider(ctx, script, seg, ratio, localT, segDur);
      const prog = easeInOutCubic((localT - (segDur - outDur)) / outDur);
      const cy = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy, W, H - cy);
      ctx.clip();
      renderBodyBlockScene(ctx, script, plan, nextSeg, ratio, nextSeg.startSec);
      ctx.restore();

      ctx.fillStyle = activeTheme.accent;
      ctx.fillRect(0, cy, W, 8);
    } else {
      renderChapterDivider(ctx, script, seg, ratio, localT, segDur);
    }
  } else if (seg.kind === 'block') {
    renderBodyBlockScene(ctx, script, plan, seg, ratio, t);
  } else if (seg.kind === 'outro') {
    const localT = t - seg.startSec;
    const riseDur = 0.35;

    if (localT < riseDur && prevSeg) {
      // Attached Dark Outro Curtain: CTA & pill button travel INSIDE the rising dark curtain (zero dead frame!)
      if (prevSeg.kind === 'block') {
        renderBodyBlockScene(ctx, script, plan, prevSeg, ratio, prevSeg.endSec);
      } else {
        ctx.fillStyle = activeTheme.paperBg;
        ctx.fillRect(0, 0, W, H);
      }

      const prog = easeOutQuart(localT / riseDur);
      const curtainY = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, curtainY, W, H - curtainY);
      ctx.clip();
      ctx.translate(0, curtainY);
      renderOutroScene(ctx, script, ratio, localT);
      ctx.restore();

      ctx.fillStyle = activeTheme.accent;
      ctx.fillRect(0, curtainY, W, 8);
    } else {
      renderOutroScene(ctx, script, ratio, localT);
    }
  }

  if (options?.showSafeZone) {
    renderSafeZoneOverlay(ctx, ratio);
  }

  ctx.restore();
}

/**
 * Renders Cover IG 4:5 (1080x1350 PNG) when ratio is 9:16,
 * or Thumbnail YouTube 16:9 (1920x1080 PNG) when ratio is 16:9.
 * Uses full 100% progress bar on static cover exports!
 */
export function renderCoverOrThumbnailCanvas(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  brandTheme?: ResolvedBrandTheme
): HTMLCanvasElement {
  const theme = brandTheme ?? resolveBrandTheme();
  const cfg = VIDEO_SPEC.ratios[ratio];

  const hookCanvas = document.createElement('canvas');
  hookCanvas.width = cfg.width;
  hookCanvas.height = cfg.height;
  const hookCtx = hookCanvas.getContext('2d');
  if (!hookCtx) throw new Error('Gagal membuat konteks canvas untuk Cover/Thumbnail.');

  // Render settled Hook frame with 100% full progress bar
  renderStudioFrame(hookCtx, script, plan, ratio, 1.8, {
    showSafeZone: false,
    brandTheme: theme,
    isStaticCover: true,
  });

  if (ratio === '16:9') {
    return hookCanvas;
  }

  // Cover IG 4:5 (1080x1350) cropped cleanly from settled 9:16 Hook
  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = cfg.coverWidth; // 1080
  coverCanvas.height = cfg.coverHeight; // 1350
  const coverCtx = coverCanvas.getContext('2d');
  if (!coverCtx) throw new Error('Gagal membuat konteks canvas Cover 4:5.');

  coverCtx.fillStyle = theme.darkBg;
  coverCtx.fillRect(0, 0, cfg.coverWidth, cfg.coverHeight);
  coverCtx.drawImage(hookCanvas, 0, 118, 1080, 1350, 0, 0, 1080, 1350);

  // Stamp brand handle cleanly at bottom-left of 4:5 cover
  const handle = theme.watermark || VIDEO_SPEC.brandHandle;
  coverCtx.save();
  coverCtx.fillStyle = theme.accent;
  coverCtx.fillRect(cfg.safeX, 1246, 10, 26);
  coverCtx.fillStyle = 'rgba(255,255,255,0.28)';
  coverCtx.fillRect(cfg.safeX + 14, 1256, 10, 16);
  coverCtx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  coverCtx.fillStyle = 'rgba(255,255,255,0.86)';
  coverCtx.textAlign = 'left';
  coverCtx.textBaseline = 'alphabetic';
  coverCtx.fillText(handle, cfg.safeX + 38, 1268);
  coverCtx.restore();

  return coverCanvas;
}
