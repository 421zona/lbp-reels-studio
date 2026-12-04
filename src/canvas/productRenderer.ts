import {
  AspectRatioId,
  BRAND_COLORS,
  parseProductHighlights,
  parseProductValueCompare,
  ProductAffiliateConfig,
  ResolvedBrandTheme,
  resolveBrandTheme,
  TimelinePlan,
  TimelineSegment,
  VIDEO_SPEC,
} from '../types/studio';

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

/** Deterministic Kinetic Text Decode / Scramble (clean monospace glyph resolve left-to-right) */
function decodeScrambleText(target: string, progress: number, frameSeed: number): string {
  const clean = (target || '').trim();
  if (!clean) return '';
  if (progress >= 0.995) return clean;
  const glyphs = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/-+';
  const lockedCount = Math.floor(clean.length * clamp(progress, 0, 1));
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ' || i < lockedCount) {
      out += ch;
    } else if (i < lockedCount + 6) {
      const idx = Math.abs(Math.floor(frameSeed * 18 + i * 7)) % glyphs.length;
      out += glyphs[idx];
    } else {
      out += '·';
    }
  }
  return out;
}

/**
 * Draws an uploaded product photo with object-fit: cover + Ken Burns zoom,
 * or a clean geometric editorial studio backdrop if no photo is uploaded yet (100% Zero Living Creatures).
 */
function drawProductPhotoCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom: number,
  theme: ResolvedBrandTheme,
  radius = 0
): void {
  ctx.save();
  if (radius > 0) {
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  const ready =
    img &&
    typeof img.naturalWidth === 'number' &&
    img.naturalWidth > 0 &&
    typeof img.naturalHeight === 'number' &&
    img.naturalHeight > 0;

  if (ready && img) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / Math.max(1, h);
    let drawW = w;
    let drawH = h;
    if (imgRatio > boxRatio) {
      drawH = h;
      drawW = h * imgRatio;
    } else {
      drawW = w;
      drawH = w / imgRatio;
    }
    const scaledW = drawW * zoom;
    const scaledH = drawH * zoom;
    const dx = x + (w - scaledW) / 2;
    const dy = y + (h - scaledH) / 2;
    ctx.drawImage(img, dx, dy, scaledW, scaledH);
  } else {
    // Tasteful Geometric Editorial Pedestal Backdrop (0% living creatures)
    ctx.fillStyle = theme.darkBg;
    ctx.fillRect(x, y, w, h);

    // Architectural warm spotlight geometry
    const cx = x + w * 0.5;
    const cy = y + h * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);

    ctx.fillStyle = theme.darkCard;
    roundedRectPath(ctx, -w * 0.34, -h * 0.24, w * 0.68, h * 0.48, 28);
    ctx.fill();

    // Subtle matte accent geometric pedestal frame
    ctx.strokeStyle = rgbaHex(theme.accent, 0.55);
    ctx.lineWidth = 3;
    roundedRectPath(ctx, -w * 0.26, -h * 0.16, w * 0.52, h * 0.32, 18);
    ctx.stroke();

    // Geometric cube icon (pure vector box, zero faces/creatures)
    const boxS = Math.min(w, h) * 0.11;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(-boxS / 2, -boxS / 2 - 14, boxS, boxS);
    ctx.fillStyle = rgbaHex(theme.accent, 0.22);
    ctx.fillRect(-boxS / 2 + 12, -boxS / 2 - 2, boxS - 24, boxS - 24);

    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('UPLOAD FOTO PRODUK (JPG / PNG / WEBP)', 0, boxS / 2 + 12);
    ctx.restore();
  }

  ctx.restore();
}

function drawTiltedBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  angleDeg: number,
  bgColor: string,
  textColor: string,
  localT: number,
  maxWidth?: number
): void {
  const sp = springEase(clamp(localT / 0.34, 0, 1));
  const text = (label || '').trim().toUpperCase();
  if (!text) return;

  ctx.save();
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const rawW = ctx.measureText(text).width + 44;
  const w = maxWidth ? Math.min(maxWidth, rawW) : rawW;
  const h = 48;

  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((angleDeg * Math.PI) / 180);
  const scale = 0.86 + 0.14 * sp;
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(localT * 4.2, 0, 1);

  roundedRectPath(ctx, -w / 2 + 5, -h / 2 + 5, w, h, 8);
  ctx.fillStyle = 'rgba(10, 15, 30, 0.22)';
  ctx.fill();

  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = bgColor;
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1, w - 24);
  ctx.restore();
}

function drawProductWatermark(
  ctx: CanvasRenderingContext2D,
  ratio: AspectRatioId,
  darkBg: boolean,
  theme: ResolvedBrandTheme
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const handle = theme.watermark || VIDEO_SPEC.brandHandle;
  ctx.save();
  if (ratio === '9:16') {
    const x = cfg.safeX;
    const y = cfg.footerY;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(x, y - 22, 10, 26);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.28)' : 'rgba(10,15,30,0.22)';
    ctx.fillRect(x + 14, y - 12, 10, 16);
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.88)' : rgbaHex(theme.ink, 0.74);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(handle, x + 38, y);
  } else {
    const rightX = cfg.safeMaxX;
    const y = cfg.footerY;
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(handle).width;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(rightX - tw - 34, y - 20, 9, 24);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.28)' : 'rgba(10,15,30,0.22)';
    ctx.fillRect(rightX - tw - 21, y - 11, 9, 15);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.88)' : rgbaHex(theme.ink, 0.74);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(handle, rightX, y);
  }
  ctx.restore();
}

/**
 * Full-Bleed Brand Curtain Outro with Centered White CTA Capsule (shared by Cinemagraph & Multi-Slide).
 */
function renderProductOutroScene(
  ctx: CanvasRenderingContext2D,
  config: ProductAffiliateConfig,
  ratio: AspectRatioId,
  localT: number,
  theme: ResolvedBrandTheme
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  ctx.fillStyle = theme.darkBg;
  ctx.fillRect(0, 0, W, H);

  const sp = springEase(clamp(localT / 0.36, 0, 1));
  const isActivated = localT >= 0.42;
  const actT = Math.max(0, localT - 0.42);
  const ctaLabel = (config.ctaLink || 'Cek Keranjang Kuning').trim();
  const catTag = (config.categoryTag || 'REKOMENDASI PRODUK').trim().toUpperCase();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const centerX = W / 2;
  const topY = isWide ? 185 : 390;

  // Accent top badge
  ctx.font = '700 21px "JetBrains Mono", monospace';
  const tagW = Math.min(sw, ctx.measureText(catTag).width + 52);
  roundedRectPath(ctx, centerX - tagW / 2, topY, tagW, 46, 23);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.fillStyle = theme.accentTextOnAccent;
  ctx.textBaseline = 'middle';
  ctx.fillText(catTag, centerX, topY + 24);

  // Product Name Headline
  ctx.textBaseline = 'top';
  const titleSize = isWide ? 66 : config.productName.length > 36 ? 58 : 68;
  ctx.font = `700 ${titleSize}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = theme.textOnDark;
  const titleLines = wrapText(ctx, config.productName || 'Produk Pilihan', sw - 40, 3);
  let curY = topY + 86 + (1 - sp) * 24;
  titleLines.forEach((line) => {
    ctx.fillText(line, centerX, curY);
    curY += Math.round(titleSize * 1.16);
  });

  // Price Promo subline
  if (config.pricePromo.trim()) {
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.fillStyle = theme.accent;
    ctx.fillText(config.pricePromo.trim(), centerX, curY + 18);
    curY += 76;
  } else {
    curY += 28;
  }

  // Centered White CTA Capsule with crisp ripple on snap
  const pillW = Math.min(sw, isWide ? 760 : 720);
  const pillH = 114;
  const pillX = centerX - pillW / 2;
  const pillY = Math.min(curY + 34, isWide ? 680 : 1080);

  if (isActivated) {
    const rip = clamp(actT / 0.72, 0, 1);
    if (rip < 1) {
      const exp = easeOutQuart(rip) * 44;
      roundedRectPath(
        ctx,
        pillX - exp,
        pillY - exp * 0.45,
        pillW + exp * 2,
        pillH + exp * 0.9,
        (pillH + exp * 0.9) / 2
      );
      ctx.strokeStyle = rgbaHex(theme.accent, (1 - rip) * 0.75);
      ctx.lineWidth = Math.max(2, 5 * (1 - rip));
      ctx.stroke();
    }
  }

  const btnScale = isActivated ? 0.96 + 0.04 * springEase(clamp(actT / 0.3, 0, 1)) : 1;
  ctx.save();
  ctx.translate(centerX, pillY + pillH / 2);
  ctx.scale(btnScale, btnScale);

  roundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
  ctx.fillStyle = BRAND_COLORS.white;
  ctx.fill();
  ctx.strokeStyle = isActivated ? theme.accent : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '700 34px "Space Grotesk", sans-serif';
  ctx.fillStyle = theme.darkBg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isActivated ? `✓ ${ctaLabel.toUpperCase()}` : ctaLabel.toUpperCase(), 0, 2, pillW - 64);
  ctx.restore();

  ctx.restore();
  drawProductWatermark(ctx, ratio, true, theme);
}

/**
 * STYLE B: Cinemagraph Photo-Overlay (15 Detik)
 * Full-bleed photo with continuous 1.00 -> 1.04 micro-zoom, dark scrim vignette behind text,
 * Kinetic Text Decode (1.3-2.6s), Spec/Value Upgrade (6.0-12.5s), and Full-Bleed Brand Curtain Outro (12.5-15.0s).
 */
function renderCinemagraphFrame(
  ctx: CanvasRenderingContext2D,
  config: ProductAffiliateConfig,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  t: number,
  theme: ResolvedBrandTheme,
  images?: Record<string, HTMLImageElement>,
  isStaticCover = false
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;

  const primaryPhoto = config.photos[0];
  const heroImg = primaryPhoto ? images?.[primaryPhoto.id] : undefined;
  const totalDur = Math.max(12.5, plan.totalDurationSec);

  // Continuous gentle 1.00 -> 1.04 micro-zoom across photo duration
  const zoom = isStaticCover ? 1.02 : 1.0 + 0.04 * clamp(t / 12.5, 0, 1);

  const renderBasePhotoScene = (sceneT: number) => {
    const z = isStaticCover ? 1.02 : 1.0 + 0.04 * clamp(sceneT / 12.5, 0, 1);
    drawProductPhotoCover(ctx, heroImg, 0, 0, W, H, z, theme, 0);

    // Subtle dark editorial vignette scrim behind text areas so typography is always high-contrast
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.48);
    topGrad.addColorStop(0, 'rgba(10, 15, 30, 0.72)');
    topGrad.addColorStop(0.65, 'rgba(10, 15, 30, 0.34)');
    topGrad.addColorStop(1, 'rgba(10, 15, 30, 0.04)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H * 0.48);

    const botGrad = ctx.createLinearGradient(0, H * 0.46, 0, H);
    botGrad.addColorStop(0, 'rgba(10, 15, 30, 0.05)');
    botGrad.addColorStop(0.55, 'rgba(10, 15, 30, 0.62)');
    botGrad.addColorStop(1, 'rgba(10, 15, 30, 0.86)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, H * 0.46, W, H * 0.54);

    // Category pill at top safe zone
    const cat = (config.categoryTag || 'REKOMENDASI PRODUK').trim().toUpperCase();
    ctx.save();
    ctx.font = '700 20px "JetBrains Mono", monospace';
    const pillW = Math.min(sw, ctx.measureText(cat).width + 48);
    roundedRectPath(ctx, sx, isWide ? 82 : 168, pillW, 44, 22);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentTextOnAccent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cat, sx + 24, (isWide ? 82 : 168) + 23, pillW - 36);
    ctx.restore();

    // 1.3s -> 12.5s: Kinetic Text Decode / Scramble Title
    if (sceneT >= 1.3 || isStaticCover) {
      const decodeProg = isStaticCover ? 1 : clamp((sceneT - 1.3) / 1.15, 0, 1);
      const rawTitle = config.productName || 'Produk Pilihan Terbaik';
      const displayTitle = decodeScrambleText(rawTitle, decodeProg, sceneT);

      const titleY = isWide ? 156 : 244;
      const fontSize = isWide ? 62 : rawTitle.length > 34 ? 60 : 72;
      ctx.save();
      ctx.font =
        decodeProg < 0.98
          ? `700 ${Math.round(fontSize * 0.9)}px "JetBrains Mono", monospace`
          : `700 ${fontSize}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = BRAND_COLORS.white;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, displayTitle, isWide ? 1050 : sw, 3);
      lines.forEach((line, idx) => {
        ctx.fillText(line, sx, titleY + idx * Math.round(fontSize * 1.14));
      });

      // Gold underline bar below decoded title
      const barW = 140 * easeOutQuart(decodeProg);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(sx, titleY + lines.length * Math.round(fontSize * 1.14) + 16, Math.max(18, barW), 6);
      ctx.restore();
    }

    // 2.6s -> 6.0s: Clean Product Focus Highlight Strip (stays strictly above VO zone y=1280)
    const highlights = parseProductHighlights(config.highlights);
    if (!isStaticCover && sceneT >= 2.6 && sceneT < 6.0 && highlights[0]) {
      const showT = sceneT - 2.6;
      const sp = springEase(clamp(showT / 0.36, 0, 1));
      const stripY = isWide ? 720 : 1030;
      const stripH = 156;
      ctx.save();
      ctx.translate(0, (1 - sp) * 24);
      ctx.globalAlpha = clamp(showT * 4, 0, 1);

      roundedRectPath(ctx, sx, stripY, sw, stripH, 20);
      ctx.fillStyle = 'rgba(10, 15, 30, 0.78)';
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillStyle = theme.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('KEUNGGULAN UTAMA', sx + 34, stripY + 26);

      ctx.font = '700 34px "Space Grotesk", sans-serif';
      ctx.fillStyle = BRAND_COLORS.white;
      const hlLines = wrapText(ctx, highlights[0], sw - 68, 2);
      hlLines.forEach((l, i) => ctx.fillText(l, sx + 34, stripY + 60 + i * 42));
      ctx.restore();
    }

    // 6.0s -> 12.5s (and static cover): Spec / Value Upgrade Block + 2 Corner Bonus Badges
    if (sceneT >= 6.0 || isStaticCover) {
      const upT = isStaticCover ? 2.5 : sceneT - 6.0;
      const sp = springEase(clamp(upT / 0.4, 0, 1));
      const strikeProg = isStaticCover ? 1 : easeOutQuart(clamp((upT - 0.35) / 0.32, 0, 1));
      const newPop = isStaticCover ? 1 : springEase(clamp((upT - 0.58) / 0.42, 0, 1));
      const parsedVal = parseProductValueCompare(config.valueCompare);

      const cardY = isWide ? 520 : 730;
      const cardH = isWide ? 365 : 475;
      const cardW = isWide ? Math.min(sw, 1140) : sw;

      ctx.save();
      ctx.translate(0, (1 - sp) * 32);
      ctx.globalAlpha = isStaticCover ? 1 : clamp(upT * 4, 0, 1);

      // Clean high-contrast dark frosted card
      roundedRectPath(ctx, sx, cardY, cardW, cardH, 24);
      ctx.fillStyle = 'rgba(10, 15, 30, 0.86)';
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      if (parsedVal && parsedVal.oldVal) {
        // Old Value Struck Through -> Jumbo New Value
        ctx.font = '700 19px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.accent;
        ctx.fillText('NILAI UPGRADE & PENAWARAN', sx + 40, cardY + 34);

        ctx.font = '600 42px "Space Grotesk", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.56)';
        const oldY = cardY + 78;
        ctx.fillText(parsedVal.oldVal, sx + 40, oldY);
        const oldW = ctx.measureText(parsedVal.oldVal).width;

        // Animated Crimson Strikethrough
        if (strikeProg > 0.01) {
          ctx.strokeStyle = theme.crimson;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx + 34, oldY + 23);
          ctx.lineTo(sx + 34 + (oldW + 14) * strikeProg, oldY + 23);
          ctx.stroke();
        }

        // Jumbo New Value Pop
        ctx.save();
        const newY = oldY + 62;
        const newScale = 0.88 + 0.12 * newPop;
        ctx.translate(sx + 40, newY);
        ctx.scale(newScale, newScale);
        ctx.font = `700 ${isWide ? 84 : 88}px "Space Grotesk", sans-serif`;
        ctx.fillStyle = BRAND_COLORS.white;
        ctx.fillText(parsedVal.newVal || config.pricePromo || 'LEBIH HEMAT', 0, 0, cardW - 80);
        ctx.restore();
      } else {
        // No old->new comparison: highlight Promo Price & Headline directly
        ctx.font = '700 19px "JetBrains Mono", monospace';
        ctx.fillStyle = theme.accent;
        ctx.fillText('PENAWARAN SPESIAL', sx + 40, cardY + 38);

        ctx.font = `700 ${isWide ? 76 : 74}px "Space Grotesk", sans-serif`;
        ctx.fillStyle = BRAND_COLORS.white;
        ctx.fillText(config.pricePromo || config.productName, sx + 40, cardY + 86, cardW - 80);
      }

      // Promo price strip inside upgrade card
      if (config.pricePromo.trim()) {
        const promoY = cardY + (isWide ? 248 : 272);
        roundedRectPath(ctx, sx + 40, promoY, cardW - 80, 66, 14);
        ctx.fillStyle = theme.emerald;
        ctx.fill();
        ctx.font = '700 30px "JetBrains Mono", monospace';
        ctx.fillStyle = BRAND_COLORS.white;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(config.pricePromo.trim(), sx + 64, promoY + 34, cardW - 128);
      }

      // Highlight bullet list bottom line
      if (highlights.length > 0) {
        const footY = cardY + cardH - 54;
        ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.84)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`✓ ${highlights.slice(0, 2).join('  ·  ')}`, sx + 40, footY, cardW - 80);
      }

      // 2 Tilted Corner Bonus Badges (-2 deg top-right, +1.8 deg bottom-right)
      if (highlights[0]) {
        drawTiltedBadge(
          ctx,
          highlights[0].slice(0, 26),
          sx + cardW - 350,
          cardY - 24,
          -2,
          theme.accent,
          theme.accentTextOnAccent,
          isStaticCover ? 1 : Math.max(0, upT - 0.8),
          340
        );
      }
      if (highlights[1]) {
        drawTiltedBadge(
          ctx,
          highlights[1].slice(0, 26),
          sx + 32,
          cardY + cardH - 22,
          1.8,
          theme.emerald,
          BRAND_COLORS.white,
          isStaticCover ? 1 : Math.max(0, upT - 1.1),
          360
        );
      }

      ctx.restore();
    }

    drawProductWatermark(ctx, ratio, true, theme);
  };

  if (isStaticCover) {
    renderBasePhotoScene(8.5);
    return;
  }

  // 12.5s -> 15.0s: Full-Bleed Brand Color Curtain Outro with 8px accent edge
  const outroSeg = plan.segments.find((s) => s.kind === 'product_outro');
  const outroStart = outroSeg?.startSec ?? Math.max(12.5, totalDur - 2.5);
  if (t >= outroStart) {
    const localT = t - outroStart;
    const riseDur = 0.36;
    if (localT < riseDur) {
      renderBasePhotoScene(outroStart);
      const prog = easeOutQuart(localT / riseDur);
      const cy = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy, W, H - cy);
      ctx.clip();
      ctx.translate(0, cy);
      renderProductOutroScene(ctx, config, ratio, localT, theme);
      ctx.restore();

      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, cy, W, 8);
    } else {
      renderProductOutroScene(ctx, config, ratio, localT, theme);
    }
    return;
  }

  // Silence unused variable warning for zoom calculation
  void zoom;
  renderBasePhotoScene(t);
}

/**
 * STYLE A: Multi-Slide Showcase
 * Clean product cards with Ken Burns zoom-in (1.00 -> 1.06), Gold-Edge Wipe transitions between photos,
 * tilted -2 deg price badge, highlights, and Brand Curtain Outro.
 */
function renderMultiSlideFrame(
  ctx: CanvasRenderingContext2D,
  config: ProductAffiliateConfig,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  t: number,
  theme: ResolvedBrandTheme,
  images?: Record<string, HTMLImageElement>,
  isStaticCover = false
): void {
  const cfg = VIDEO_SPEC.ratios[ratio];
  const W = cfg.width;
  const H = cfg.height;
  const isWide = ratio === '16:9';
  const sx = cfg.safeX;
  const sw = cfg.safeWidth;
  const highlights = parseProductHighlights(config.highlights);
  const parsedVal = parseProductValueCompare(config.valueCompare);

  const drawHookCard = (localT: number, segDur: number, staticMode = false) => {
    ctx.fillStyle = theme.darkBg;
    ctx.fillRect(0, 0, W, H);

    const cat = (config.categoryTag || 'REKOMENDASI PRODUK').trim().toUpperCase();
    ctx.save();
    ctx.font = '700 21px "JetBrains Mono", monospace';
    const tagW = Math.min(sw, ctx.measureText(cat).width + 52);
    roundedRectPath(ctx, sx, isWide ? 96 : 190, tagW, 46, 23);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentTextOnAccent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cat, sx + 26, (isWide ? 96 : 190) + 24);
    ctx.restore();

    const firstPhoto = config.photos[0];
    const firstImg = firstPhoto ? images?.[firstPhoto.id] : undefined;
    const zoom = staticMode ? 1.03 : 1.0 + 0.05 * clamp(localT / Math.max(0.1, segDur), 0, 1);

    if (!isWide) {
      // 9:16 Hook: Hero Title + Borderless Product Photo Preview Card + Tilted -2 deg Price Badge
      const fontSize = config.productName.length > 36 ? 60 : 72;
      ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = theme.textOnDark;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, config.productName || 'Produk Pilihan', sw, 3);
      lines.forEach((l, i) => ctx.fillText(l, sx, 266 + i * Math.round(fontSize * 1.12)));

      const photoY = Math.min(266 + lines.length * Math.round(fontSize * 1.12) + 34, 540);
      const photoH = Math.max(440, 1210 - photoY);
      drawProductPhotoCover(ctx, firstImg, sx, photoY, sw, photoH, zoom, theme, 24);

      if (config.pricePromo.trim()) {
        drawTiltedBadge(
          ctx,
          config.pricePromo.trim(),
          sx + 28,
          photoY + photoH - 72,
          -2,
          theme.accent,
          theme.accentTextOnAccent,
          staticMode ? 1 : localT,
          sw - 56
        );
      }
    } else {
      // 16:9 Split Hook: Left Headline + Price | Right Product Photo Card
      const leftW = 860;
      const rightX = sx + leftW + 56;
      const rightW = cfg.safeMaxX - rightX;

      ctx.font = '700 66px "Space Grotesk", sans-serif';
      ctx.fillStyle = theme.textOnDark;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, config.productName || 'Produk Pilihan', leftW, 3);
      lines.forEach((l, i) => ctx.fillText(l, sx, 194 + i * 78));

      if (config.pricePromo.trim()) {
        drawTiltedBadge(
          ctx,
          config.pricePromo.trim(),
          sx,
          500,
          -2,
          theme.accent,
          theme.accentTextOnAccent,
          staticMode ? 1 : localT,
          leftW
        );
      }

      if (highlights[0]) {
        ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        const hLines = wrapText(ctx, `✓ ${highlights[0]}`, leftW, 2);
        hLines.forEach((l, i) => ctx.fillText(l, sx, 594 + i * 42));
      }

      drawProductPhotoCover(ctx, firstImg, rightX, 130, rightW, 740, zoom, theme, 24);
    }

    drawProductWatermark(ctx, ratio, true, theme);
  };

  const drawSlideCard = (seg: TimelineSegment, localT: number, segDur: number) => {
    ctx.fillStyle = theme.paperBg;
    ctx.fillRect(0, 0, W, H);

    const slideIdx = seg.photoIndex ?? 0;
    const totalSlides = Math.max(1, config.photos.length);
    const photoAsset = config.photos[slideIdx % Math.max(1, config.photos.length)];
    const photoImg = photoAsset ? images?.[photoAsset.id] : undefined;
    // Smooth Ken Burns zoom-in 1.00 -> 1.06
    const zoom = 1.0 + 0.06 * easeOutCubic(clamp(localT / Math.max(0.2, segDur), 0, 1));
    const highlightText =
      highlights[slideIdx % Math.max(1, highlights.length)] || config.pricePromo || config.productName;

    // Editorial Top Bar
    const counter = `${String(slideIdx + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;
    ctx.save();
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = theme.mutedInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((config.categoryTag || 'SHOWCASE PRODUK').toUpperCase(), sx, isWide ? 56 : 104);
    ctx.textAlign = 'right';
    ctx.fillText(counter, sx + sw, isWide ? 56 : 104);

    // Thin progress bar
    const ruleY = isWide ? 96 : 144;
    ctx.fillStyle = theme.inactiveCard;
    ctx.fillRect(sx, ruleY, sw, 5);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(sx, ruleY, sw * clamp(t / Math.max(0.1, plan.totalDurationSec), 0, 1), 5);
    ctx.restore();

    if (!isWide) {
      // 9:16 Clean Product Photo Card (y=176..860) + Editorial Info Card (y=892..1235)
      const photoY = 178;
      const photoH = 684;

      // Borderless clean white matte frame around photo
      roundedRectPath(ctx, sx, photoY, sw, photoH, 24);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      drawProductPhotoCover(ctx, photoImg, sx + 14, photoY + 14, sw - 28, photoH - 28, zoom, theme, 18);

      // Tilted -2 deg Price Badge on corner of photo card
      if (config.pricePromo.trim()) {
        drawTiltedBadge(
          ctx,
          config.pricePromo.trim(),
          sx + 32,
          photoY + photoH - 70,
          -2,
          theme.accent,
          theme.accentTextOnAccent,
          localT,
          sw - 64
        );
      }

      // Highlight / Value Card cleanly above VO zone y=1280
      const infoY = photoY + photoH + 28;
      const infoH = 1235 - infoY;
      const infoR = theme.cardRadius ?? 22;
      if (theme.id === 'neo_brutalism' && theme.cardHardShadowOffset && theme.cardHardShadowColor) {
        roundedRectPath(
          ctx,
          sx + theme.cardHardShadowOffset,
          infoY + theme.cardHardShadowOffset,
          sw,
          infoH,
          infoR
        );
        ctx.fillStyle = theme.cardHardShadowColor;
        ctx.fill();
      }
      roundedRectPath(ctx, sx, infoY, sw, infoH, infoR);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle =
        theme.id === 'neo_brutalism' && theme.cardBorderColor
          ? theme.cardBorderColor
          : theme.accent;
      ctx.lineWidth =
        theme.id === 'neo_brutalism' && theme.cardBorderWidth ? theme.cardBorderWidth : 3.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '700 19px "JetBrains Mono", monospace';
      ctx.fillStyle = theme.emerald;
      ctx.fillText(
        parsedVal && parsedVal.oldVal && slideIdx === 0
          ? `${parsedVal.oldVal.toUpperCase()} → ${parsedVal.newVal.toUpperCase()}`
          : `KEUNGGULAN 0${slideIdx + 1}`,
        sx + 36,
        infoY + 28
      );

      ctx.font = '700 38px "Space Grotesk", sans-serif';
      ctx.fillStyle = theme.ink;
      const hLines = wrapText(ctx, highlightText, sw - 72, 3);
      hLines.forEach((l, i) => ctx.fillText(l, sx + 36, infoY + 68 + i * 48));
    } else {
      // 16:9 Two-Column Showcase: Left Large Photo Card | Right Highlight + Value + Price
      const photoW = 920;
      const photoY = 126;
      const photoH = 740;
      roundedRectPath(ctx, sx, photoY, photoW, photoH, 24);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      drawProductPhotoCover(ctx, photoImg, sx + 14, photoY + 14, photoW - 28, photoH - 28, zoom, theme, 18);

      if (config.pricePromo.trim()) {
        drawTiltedBadge(
          ctx,
          config.pricePromo.trim(),
          sx + 34,
          photoY + photoH - 72,
          -2,
          theme.accent,
          theme.accentTextOnAccent,
          localT,
          photoW - 68
        );
      }

      const rightX = sx + photoW + 44;
      const rightW = sw - photoW - 44;
      const rightR = theme.cardRadius ?? 24;
      if (theme.id === 'neo_brutalism' && theme.cardHardShadowOffset && theme.cardHardShadowColor) {
        roundedRectPath(
          ctx,
          rightX + theme.cardHardShadowOffset,
          photoY + theme.cardHardShadowOffset,
          rightW,
          photoH,
          rightR
        );
        ctx.fillStyle = theme.cardHardShadowColor;
        ctx.fill();
      }
      roundedRectPath(ctx, rightX, photoY, rightW, photoH, rightR);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle =
        theme.id === 'neo_brutalism' && theme.cardBorderColor
          ? theme.cardBorderColor
          : theme.accent;
      ctx.lineWidth =
        theme.id === 'neo_brutalism' && theme.cardBorderWidth ? theme.cardBorderWidth : 3.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillStyle = theme.emerald;
      ctx.fillText(`KEUNGGULAN 0${slideIdx + 1}`, rightX + 40, photoY + 42);

      ctx.font = '700 44px "Space Grotesk", sans-serif';
      ctx.fillStyle = theme.ink;
      const hLines = wrapText(ctx, highlightText, rightW - 80, 4);
      hLines.forEach((l, i) => ctx.fillText(l, rightX + 40, photoY + 92 + i * 56));

      if (parsedVal && parsedVal.oldVal) {
        const valY = photoY + 380;
        ctx.font = '600 32px "Space Grotesk", sans-serif';
        ctx.fillStyle = theme.mutedInk;
        ctx.fillText(parsedVal.oldVal, rightX + 40, valY);
        const ow = ctx.measureText(parsedVal.oldVal).width;
        ctx.strokeStyle = theme.crimson;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(rightX + 36, valY + 18);
        ctx.lineTo(rightX + 44 + ow, valY + 18);
        ctx.stroke();

        ctx.font = '700 62px "Space Grotesk", sans-serif';
        ctx.fillStyle = theme.ink;
        ctx.fillText(parsedVal.newVal, rightX + 40, valY + 46, rightW - 80);
      }

      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = theme.mutedInk;
      const nameLines = wrapText(ctx, config.productName, rightW - 80, 2);
      nameLines.forEach((l, i) => ctx.fillText(l, rightX + 40, photoY + photoH - 124 + i * 36));
    }

    drawProductWatermark(ctx, ratio, false, theme);
  };

  if (isStaticCover) {
    drawHookCard(1.8, 2.4, true);
    return;
  }

  let segIdx = plan.segments.findIndex((s) => t >= s.startSec && t < s.endSec);
  if (segIdx < 0) segIdx = plan.segments.length - 1;
  const seg = plan.segments[segIdx];
  const prevSeg = segIdx > 0 ? plan.segments[segIdx - 1] : null;
  const nextSeg = segIdx < plan.segments.length - 1 ? plan.segments[segIdx + 1] : null;
  const localT = Math.max(0, t - seg.startSec);
  const segDur = Math.max(0.1, seg.endSec - seg.startSec);

  if (seg.kind === 'product_hook') {
    drawHookCard(localT, segDur);
  } else if (seg.kind === 'wipe_in') {
    const hookSeg = plan.segments[0];
    drawHookCard(hookSeg.endSec, hookSeg.endSec);
    const prog = easeInOutCubic(localT / segDur);
    const cy = Math.round(H * (1 - prog));

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, cy, W, H - cy);
    ctx.clip();
    if (nextSeg && nextSeg.kind === 'product_slide') {
      drawSlideCard(nextSeg, 0, Math.max(0.5, nextSeg.endSec - nextSeg.startSec));
    }
    ctx.restore();

    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, cy, W, 8);
  } else if (seg.kind === 'product_slide') {
    // Gold-Edge Wipe transition between consecutive product slides (0.28s)
    const wipeDur = 0.28;
    if (localT < wipeDur && prevSeg && prevSeg.kind === 'product_slide') {
      drawSlideCard(prevSeg, prevSeg.endSec - prevSeg.startSec, prevSeg.endSec - prevSeg.startSec);
      const prog = easeInOutCubic(localT / wipeDur);
      const cy = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy, W, H - cy);
      ctx.clip();
      drawSlideCard(seg, localT, segDur);
      ctx.restore();

      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, cy, W, 8);
    } else {
      drawSlideCard(seg, localT, segDur);
    }
  } else if (seg.kind === 'product_outro') {
    const riseDur = 0.35;
    if (localT < riseDur && prevSeg && prevSeg.kind === 'product_slide') {
      drawSlideCard(prevSeg, prevSeg.endSec - prevSeg.startSec, prevSeg.endSec - prevSeg.startSec);
      const prog = easeOutQuart(localT / riseDur);
      const cy = Math.round(H * (1 - prog));

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy, W, H - cy);
      ctx.clip();
      ctx.translate(0, cy);
      renderProductOutroScene(ctx, config, ratio, localT, theme);
      ctx.restore();

      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, cy, W, 8);
    } else {
      renderProductOutroScene(ctx, config, ratio, localT, theme);
    }
  }
}

/**
 * Master Product / Affiliate Frame Renderer (supports Multi-Slide Showcase & Cinemagraph 15s, 9:16 & 16:9).
 */
export function renderProductFrame(
  ctx: CanvasRenderingContext2D,
  config: ProductAffiliateConfig,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  timeSec: number,
  options?: {
    showSafeZone?: boolean;
    brandTheme?: ResolvedBrandTheme;
    images?: Record<string, HTMLImageElement>;
    isStaticCover?: boolean;
  }
): void {
  const theme = options?.brandTheme ?? resolveBrandTheme();
  const safeT = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, Math.max(0.1, plan.totalDurationSec));

  ctx.save();
  if (config.style === 'cinemagraph') {
    renderCinemagraphFrame(ctx, config, plan, ratio, safeT, theme, options?.images, Boolean(options?.isStaticCover));
  } else {
    renderMultiSlideFrame(ctx, config, plan, ratio, safeT, theme, options?.images, Boolean(options?.isStaticCover));
  }

  if (options?.showSafeZone) {
    const cfg = VIDEO_SPEC.ratios[ratio];
    ctx.fillStyle = 'rgba(201, 168, 76, 0.14)';
    ctx.fillRect(cfg.safeX, cfg.voSafeTop, cfg.safeWidth, cfg.voSafeBottom - cfg.voSafeTop);
    ctx.strokeStyle = 'rgba(201, 168, 76, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(cfg.safeX, cfg.voSafeTop, cfg.safeWidth, cfg.voSafeBottom - cfg.voSafeTop);
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/**
 * Renders Cover 4:5 (1080x1350 PNG) or Thumbnail 16:9 (1920x1080 PNG) for Product / Affiliate Mode.
 */
export function renderProductCoverCanvas(
  config: ProductAffiliateConfig,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  brandTheme?: ResolvedBrandTheme,
  images?: Record<string, HTMLImageElement>
): HTMLCanvasElement {
  const theme = brandTheme ?? resolveBrandTheme();
  const cfg = VIDEO_SPEC.ratios[ratio];

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = cfg.width;
  baseCanvas.height = cfg.height;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) throw new Error('Gagal membuat konteks canvas Cover Produk.');

  renderProductFrame(baseCtx, config, plan, ratio, config.style === 'cinemagraph' ? 8.5 : 1.8, {
    showSafeZone: false,
    brandTheme: theme,
    images,
    isStaticCover: true,
  });

  if (ratio === '16:9') {
    return baseCanvas;
  }

  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = cfg.coverWidth;
  coverCanvas.height = cfg.coverHeight;
  const coverCtx = coverCanvas.getContext('2d');
  if (!coverCtx) throw new Error('Gagal membuat konteks canvas Cover 4:5 Produk.');

  coverCtx.fillStyle = theme.darkBg;
  coverCtx.fillRect(0, 0, cfg.coverWidth, cfg.coverHeight);
  coverCtx.drawImage(baseCanvas, 0, 100, 1080, 1350, 0, 0, 1080, 1350);

  const handle = theme.watermark || VIDEO_SPEC.brandHandle;
  coverCtx.save();
  coverCtx.fillStyle = theme.accent;
  coverCtx.fillRect(cfg.safeX, 1246, 10, 26);
  coverCtx.fillStyle = 'rgba(255,255,255,0.28)';
  coverCtx.fillRect(cfg.safeX + 14, 1256, 10, 16);
  coverCtx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  coverCtx.fillStyle = 'rgba(255,255,255,0.88)';
  coverCtx.textAlign = 'left';
  coverCtx.textBaseline = 'alphabetic';
  coverCtx.fillText(handle, cfg.safeX + 38, 1268);
  coverCtx.restore();

  return coverCanvas;
}
