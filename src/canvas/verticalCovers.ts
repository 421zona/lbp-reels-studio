import {
  parseProductValueCompare,
  ProductAffiliateConfig,
  resolveBrandTheme,
  ResolvedBrandTheme,
  StudioMode,
  StudioScript,
  VIDEO_SPEC,
} from '../types/studio';

export type VerticalCoverVariant = 'ig' | 'yt_shorts';

export interface VerticalCoverOptions {
  mode?: StudioMode;
  productConfig?: ProductAffiliateConfig;
  brandTheme?: ResolvedBrandTheme;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // Ensure last line fits maxWidth cleanly
  if (lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 4 && ctx.measureText(last).width > maxWidth) {
      last = last.slice(0, -2).trimEnd() + '…';
    }
    lines[lines.length - 1] = last;
  }
  return lines;
}

function resolveCoverCopy(
  script: StudioScript,
  options?: VerticalCoverOptions
): { badge: string; headline: string; subtitle: string } {
  if (options?.mode === 'product' && options.productConfig) {
    const cfg = options.productConfig;
    const cmp = parseProductValueCompare(cfg.valueCompare);
    const badge = (cfg.categoryTag || 'REKOMENDASI PRODUK').trim().toUpperCase();
    const headline = (cfg.productName || 'Produk Pilihan Terbaik').trim();
    const subtitle =
      cmp && cmp.oldVal && cmp.newVal
        ? `${cmp.oldVal} → ${cmp.newVal} · ${cfg.pricePromo || cfg.ctaLink}`.trim()
        : (cfg.pricePromo || cfg.ctaLink || 'Penawaran Spesial Hari Ini').trim();
    return { badge, headline, subtitle };
  }

  const badge = (script.tagPill || 'STUDI KASUS · LBP').trim().toUpperCase();
  const headline = (script.hook || 'Pola Prompt Terstruktur untuk Hasil Tajam').trim();
  const subtitle = (script.konsep || 'Inti solusi praktis siap langsung dipakai.').trim();
  return { badge, headline, subtitle };
}

/**
 * Draws minimalist safe-zone vertical 9:16 covers (1080x1920 PNG):
 * - `ig` (cover_ig.png): ALL text, badge, headline, accent subtitle & handle locked strictly inside
 *   center 1:1 safe-zone (x=110..880, y=480..1360) so IG Profile Grid never crops or over-zooms text.
 * - `yt_shorts` (cover_yt_shorts.png): ALL elements locked strictly inside top-center safe-zone
 *   (x=110..900, y=420..986), leaving >=180px clean right edge and clean bottom area for YT Shorts UI.
 *
 * 100% creature-free, honors all 6 Brand Kit presets including Organic Earth-Tone & Neo-Brutalism.
 */
export function renderVerticalSafeCoverCanvas(
  variant: VerticalCoverVariant,
  script: StudioScript,
  options?: VerticalCoverOptions
): HTMLCanvasElement {
  const W = 1080;
  const H = 1920;
  const theme: ResolvedBrandTheme = options?.brandTheme ?? resolveBrandTheme();
  const { badge, headline, subtitle } = resolveCoverCopy(script, options);
  const handle = (theme.watermark || VIDEO_SPEC.brandHandle).trim();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat konteks canvas untuk Cover Vertikal 9:16.');

  const isNeo = theme.id === 'neo_brutalism';
  const isEarth = theme.id === 'organic_earth';
  const isLightSurface = isNeo || isEarth;

  // 1. Minimalist full-bleed background aligned to Brand Kit
  const bgColor = isLightSurface ? theme.paperBg : theme.darkBg;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural geometric accent framing (zero creatures, pure editorial geometry)
  ctx.save();
  if (isNeo) {
    // Subtle crisp dot grid on pastel yellow Neo-Brutalism background
    ctx.fillStyle = 'rgba(17, 24, 39, 0.08)';
    for (let gx = 60; gx < W; gx += 48) {
      for (let gy = 60; gy < H; gy += 48) {
        ctx.beginPath();
        ctx.arc(gx, gy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (isEarth) {
    // Soft organic warm paper tone band (pure geometry)
    ctx.fillStyle = 'rgba(31, 58, 46, 0.045)';
    ctx.fillRect(0, 0, W, 320);
    ctx.fillRect(0, H - 320, W, 320);
  } else {
    // Clean radial ambient glow for dark editorial themes
    const grad = ctx.createRadialGradient(W * 0.25, H * 0.38, 60, W * 0.5, H * 0.5, W * 0.95);
    grad.addColorStop(0, 'rgba(255,255,255,0.05)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();

  // 2. Strict Safe-Zone Coordinates
  // IG Reels 9:16 -> center 1:1 safe-zone: x=110..880 (w=770), y=480..1360 (h=880)
  // YT Shorts 9:16 -> top-center safe-zone: x=110..900 (w=790, 180px right clear), y=420..986 (h=566)
  const zoneX = 110;
  const zoneMaxX = variant === 'ig' ? 880 : 900;
  const zoneW = zoneMaxX - zoneX;
  const zoneTop = variant === 'ig' ? 480 : 420;
  const zoneBottom = variant === 'ig' ? 1360 : 986;
  const zoneH = zoneBottom - zoneTop;

  // 3. Optional Minimalist Framed Card Surface for Earth-Tone / Neo-Brutalism (stays strictly inside safe-zone!)
  const padX = isLightSurface ? 44 : 0;
  const padY = isLightSurface ? (variant === 'ig' ? 48 : 34) : 0;

  if (isLightSurface) {
    const rad = theme.cardRadius ?? 20;
    if (isNeo && theme.cardHardShadowOffset) {
      const off = theme.cardHardShadowOffset;
      roundedRectPath(ctx, zoneX + off, zoneTop + off, zoneW - off, zoneH - off, rad);
      ctx.fillStyle = theme.cardHardShadowColor || '#111827';
      ctx.fill();
    }
    const cardW = isNeo ? zoneW - (theme.cardHardShadowOffset || 6) : zoneW;
    const cardH = isNeo ? zoneH - (theme.cardHardShadowOffset || 6) : zoneH;
    roundedRectPath(ctx, zoneX, zoneTop, cardW, cardH, rad);
    ctx.fillStyle = theme.cardBg;
    ctx.fill();

    if (isNeo) {
      ctx.lineWidth = theme.cardBorderWidth ?? 3;
      ctx.strokeStyle = theme.cardBorderColor || '#111827';
      ctx.stroke();
    } else if (isEarth) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(31, 58, 46, 0.14)';
      ctx.stroke();
    }
  }

  const contentX = zoneX + padX;
  const contentW = (isNeo ? zoneW - 6 : zoneW) - padX * 2;
  const contentTop = zoneTop + padY;
  const contentBottom = (isNeo ? zoneBottom - 6 : zoneBottom) - padY;

  const primaryTextColor = isLightSurface ? theme.ink : theme.textOnDark;
  const secondaryHandleColor = isLightSurface ? theme.mutedInk : 'rgba(255,255,255,0.78)';

  // 4. Badge Pill (strictly inside top of safe-zone)
  ctx.save();
  const badgeFontSize = variant === 'ig' ? 22 : 20;
  const badgeH = variant === 'ig' ? 46 : 40;
  ctx.font = `700 ${badgeFontSize}px "JetBrains Mono", monospace`;
  const badgeTextW = Math.min(contentW - 44, ctx.measureText(badge).width);
  const badgeW = Math.min(contentW, badgeTextW + 40);

  if (isNeo) {
    roundedRectPath(ctx, contentX + 4, contentTop + 4, badgeW, badgeH, 8);
    ctx.fillStyle = '#111827';
    ctx.fill();
    roundedRectPath(ctx, contentX, contentTop, badgeW, badgeH, 8);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
  } else {
    roundedRectPath(ctx, contentX, contentTop, badgeW, badgeH, isEarth ? 14 : 23);
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }

  ctx.fillStyle = theme.accentTextOnAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, contentX + 20, contentTop + badgeH / 2 + 1, badgeW - 36);
  ctx.restore();

  // 5. Left-Aligned Bold Headline (auto-sized so headline + accent bar + subtitle + handle fit 100% inside safe-zone!)
  const headlineTop = contentTop + badgeH + (variant === 'ig' ? 38 : 26);
  const maxHeadlineLines = variant === 'ig' ? 4 : 3;
  let headlineSize =
    variant === 'ig'
      ? headline.length > 56
        ? 56
        : headline.length > 36
        ? 64
        : 72
      : headline.length > 54
      ? 44
      : headline.length > 34
      ? 50
      : 56;

  ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
  let hLines = wrapLines(ctx, headline, contentW, maxHeadlineLines);

  // Guard vertical budget so elements NEVER overflow contentBottom
  const reservedBottom = variant === 'ig' ? 240 : 185;
  while (
    headlineSize > 34 &&
    headlineTop + hLines.length * Math.round(headlineSize * 1.14) > contentBottom - reservedBottom
  ) {
    headlineSize -= 4;
    ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
    hLines = wrapLines(ctx, headline, contentW, maxHeadlineLines);
  }

  const headlineLineH = Math.round(headlineSize * 1.14);
  ctx.save();
  ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = primaryTextColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  hLines.forEach((line, idx) => {
    ctx.fillText(line, contentX, headlineTop + idx * headlineLineH, contentW);
  });
  ctx.restore();

  // 6. Accent Divider Rule
  const dividerY = headlineTop + hLines.length * headlineLineH + (variant === 'ig' ? 28 : 20);
  ctx.save();
  ctx.fillStyle = theme.accent;
  roundedRectPath(ctx, contentX, dividerY, variant === 'ig' ? 144 : 116, 7, 3.5);
  ctx.fill();
  ctx.restore();

  // 7. Accent Subtitle (strictly above handle watermark)
  const subTop = dividerY + (variant === 'ig' ? 28 : 20);
  const handleRowH = variant === 'ig' ? 44 : 38;
  const maxSubBottom = contentBottom - handleRowH - (variant === 'ig' ? 28 : 18);
  const subFontSize = variant === 'ig' ? 32 : 26;
  const subLineH = Math.round(subFontSize * 1.32);
  const maxSubLines = Math.max(1, Math.min(variant === 'ig' ? 3 : 2, Math.floor((maxSubBottom - subTop) / subLineH)));

  ctx.save();
  ctx.font = `600 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const sLines = wrapLines(ctx, subtitle, contentW, maxSubLines);
  sLines.forEach((line, idx) => {
    ctx.fillText(line, contentX, subTop + idx * subLineH, contentW);
  });
  ctx.restore();

  // 8. Brand Handle Watermark (strictly anchored inside bottom of safe-zone!)
  const handleBaseY = contentBottom - 8;
  ctx.save();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(contentX, handleBaseY - 24, 9, 24);
  ctx.fillStyle = isLightSurface ? 'rgba(17,24,39,0.22)' : 'rgba(255,255,255,0.28)';
  ctx.fillRect(contentX + 13, handleBaseY - 15, 9, 15);

  ctx.font = `600 ${variant === 'ig' ? 26 : 23}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = secondaryHandleColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(handle, contentX + 34, handleBaseY, contentW - 36);
  ctx.restore();

  return canvas;
}
