export type AspectRatioId = '9:16' | '16:9';

export type DurationPresetId = 'auto' | '15' | '30' | '60' | '180' | '300';

export type MotionArchetypeId = 'AUTO' | 'A' | 'B' | 'C' | 'D';

export type MotionComponentId =
  // Archetype A: Myth-Busting & Habit Correction (3)
  | 'a_hero_capacity_gauge'
  | 'a_dim_overlay_badges'
  | 'a_wrong_strikethrough_stamp'
  // Archetype B: Data, Speed & Efficiency Proof (4)
  | 'b_timeblock_24h'
  | 'b_search_counter_flip'
  | 'b_ring_gauge_meter'
  | 'b_stepped_bar_chart'
  // Archetype C: Comparison / Before vs After (4)
  | 'c_dual_lane_race'
  | 'c_kinetic_gold_toggle'
  | 'c_vertical_wipe_slider'
  | 'c_dual_card_reveal'
  // Archetype D: Step-by-Step Prompt & UI Demo (5)
  | 'd_borderless_pindot'
  | 'd_prompt_terminal'
  | 'd_card_fanout'
  | 'd_keyboard_shortcut'
  | 'd_workspace_bento';

export type FoleySyncProfile =
  | 'warning_drop'
  | 'metric_pop'
  | 'comparison_wipe'
  | 'prompt_type'
  | 'toggle_snap'
  | 'editorial_step';

export interface MotionComponentMeta {
  id: MotionComponentId;
  archetype: Exclude<MotionArchetypeId, 'AUTO'>;
  nameId: string;
  nameEn: string;
}

export const MOTION_COMPONENT_CATALOG: MotionComponentMeta[] = [
  { id: 'a_hero_capacity_gauge', archetype: 'A', nameId: 'Hero Capacity Gauge (92px)', nameEn: 'Hero Capacity Gauge (92px)' },
  { id: 'a_dim_overlay_badges', archetype: 'A', nameId: 'Dim-and-Overlay + Tilted Badges', nameEn: 'Dim-and-Overlay + Tilted Badges' },
  { id: 'a_wrong_strikethrough_stamp', archetype: 'A', nameId: 'Core-vs-Wrong Strike + Stempel -7°', nameEn: 'Core-vs-Wrong Strike + -7° Stamp Slam' },
  { id: 'b_timeblock_24h', archetype: 'B', nameId: '24-Hour Time-Block Highlight Bar', nameEn: '24-Hour Time-Block Highlight Bar' },
  { id: 'b_search_counter_flip', archetype: 'B', nameId: 'Search-to-Counter & Flip Metric', nameEn: 'Search-to-Counter & Flip Metric' },
  { id: 'b_ring_gauge_meter', archetype: 'B', nameId: 'Circular Ring Gauge + Boros→Hemat', nameEn: 'Circular Ring Gauge + Dual-State Meter' },
  { id: 'b_stepped_bar_chart', archetype: 'B', nameId: 'Progressive Stepped Bar Chart', nameEn: 'Progressive Stepped Bar Chart' },
  { id: 'c_dual_lane_race', archetype: 'C', nameId: 'Dual-Lane Speed/Timer Race', nameEn: 'Dual-Lane Speed/Timer Race' },
  { id: 'c_kinetic_gold_toggle', archetype: 'C', nameId: 'Kinetic Gold-Dot & UI Toggle Switch', nameEn: 'Kinetic Gold-Dot & UI Toggle Switch' },
  { id: 'c_vertical_wipe_slider', archetype: 'C', nameId: 'Vertical Wipe Slider', nameEn: 'Vertical Wipe Slider' },
  { id: 'c_dual_card_reveal', archetype: 'C', nameId: 'Dual-Card Reveal (Bingkai Emas)', nameEn: 'Dual-Card Reveal (Gold Frame)' },
  { id: 'd_borderless_pindot', archetype: 'D', nameId: 'Borderless Card + Dynamic Pin-Dot', nameEn: 'Borderless Card + Dynamic Pin-Dot' },
  { id: 'd_prompt_terminal', archetype: 'D', nameId: 'Simulated Prompt Terminal', nameEn: 'Simulated Prompt Terminal' },
  { id: 'd_card_fanout', archetype: 'D', nameId: 'Card Fan-Out Showcase', nameEn: 'Card Fan-Out Showcase' },
  { id: 'd_keyboard_shortcut', archetype: 'D', nameId: 'Keyboard Shortcut Switcher (Ctrl+K)', nameEn: 'Keyboard Shortcut Switcher (Ctrl+K)' },
  { id: 'd_workspace_bento', archetype: 'D', nameId: 'AI Workspace Stepper + 2×2 Bento Grid', nameEn: 'AI Workspace Stepper + 2×2 Bento Grid' },
];

export type BlockKind = 'step' | 'prompt' | 'vs' | 'angka' | 'hening';

export interface ScriptBlock {
  id: string;
  kind: BlockKind;
  rawLine: string;
  /** Primary text (Step text, Prompt text, Climax text, or Hero Metric like "96%") */
  primary: string;
  /** Secondary text (Right/Good side for VS, descriptive label for ANGKA) */
  secondary?: string;
}

export interface StudioScript {
  tagPill: string;
  hook: string;
  konsep: string;
  blocks: ScriptBlock[];
  cta: string;
  archetype?: MotionArchetypeId;
}

export interface BatchScriptItem {
  index: number;
  slug: string;
  rawText: string;
  script: StudioScript;
  qcIssues: JargonMatch[];
}

export interface JargonRule {
  term: string;
  pattern: RegExp;
  suggestion: string;
}

export interface JargonMatch {
  term: string;
  matchedText: string;
  suggestion: string;
}

export type StudioMode = 'education' | 'product';

export type ProductVisualStyle = 'multi_slide' | 'cinemagraph';

export interface ProductPhotoAsset {
  id: string;
  name: string;
  url: string;
  width?: number;
  height?: number;
}

export interface ProductAffiliateConfig {
  style: ProductVisualStyle;
  photos: ProductPhotoAsset[];
  categoryTag: string;
  productName: string;
  valueCompare: string;
  pricePromo: string;
  highlights: string;
  ctaLink: string;
}

export const DEFAULT_PRODUCT_CONFIG: ProductAffiliateConfig = {
  style: 'cinemagraph',
  photos: [],
  categoryTag: 'REKOMENDASI PRODUK',
  productName: 'Kopi Arabika Gayo Drip Bag Premium',
  valueCompare: '100ml -> 250ml',
  pricePromo: 'Rp 49.000 · Hemat 50%',
  highlights: 'Gratis Ongkir Seluruh Indonesia\nBonus 2 Sachet Tester\nSegel Fresh Roasting Mingguan',
  ctaLink: 'Cek Keranjang Kuning',
};

export type BrandKitPresetId =
  | 'lbp_official'
  | 'umkm_clean'
  | 'editorial_minimal'
  | 'custom'
  | 'organic_earth'
  | 'neo_brutalism';

export interface BrandKitConfig {
  presetId: BrandKitPresetId;
  customPrimary: string;
  customAccent: string;
  customWatermark: string;
}

export interface ResolvedBrandTheme {
  id: BrandKitPresetId;
  nameId: string;
  nameEn: string;
  darkBg: string;
  darkCard: string;
  terminalBg: string;
  accent: string;
  accentTextOnAccent: string;
  textOnDark: string;
  paperBg: string;
  cardBg: string;
  inactiveCard: string;
  ink: string;
  mutedInk: string;
  emerald: string;
  crimson: string;
  watermark: string;
  /** Optional card radius override (e.g. 24px for Organic Earth-Tone, 12px for Neo-Brutalism) */
  cardRadius?: number;
  /** Optional hard outline border width (3px for Neo-Brutalism) */
  cardBorderWidth?: number;
  /** Optional hard outline border color (#111827 for Neo-Brutalism) */
  cardBorderColor?: string;
  /** Optional zero-blur solid shadow offset (+6px for Neo-Brutalism) */
  cardHardShadowOffset?: number;
  /** Optional zero-blur solid shadow color (#111827 for Neo-Brutalism) */
  cardHardShadowColor?: string;
}

const BRAND_KIT_STORAGE_KEY = 'lbp_studio_brand_kit';

export const DEFAULT_BRAND_KIT_CONFIG: BrandKitConfig = {
  presetId: 'lbp_official',
  customPrimary: '#162447',
  customAccent: '#c9a84c',
  customWatermark: '@akun_anda',
};

export const BRAND_KIT_PRESETS: Array<{
  id: BrandKitPresetId;
  nameId: string;
  nameEn: string;
  descId: string;
  descEn: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'lbp_official',
    nameId: 'LBP Official (Default)',
    nameEn: 'LBP Official (Default)',
    descId: 'Deep Navy #0a0f1e · Matte Gold #c9a84c · Warm Paper #f4f1ea · @learningbyprompting',
    descEn: 'Deep Navy #0a0f1e · Matte Gold #c9a84c · Warm Paper #f4f1ea · @learningbyprompting',
    swatches: ['#0a0f1e', '#c9a84c', '#f4f1ea'],
  },
  {
    id: 'umkm_clean',
    nameId: 'UMKM Clean Light',
    nameEn: 'UMKM Clean Light',
    descId: 'Putih Bersih #ffffff · Hijau Emerald #1e825c · Aksen Hangat #d97706',
    descEn: 'Clean White #ffffff · Emerald Green #1e825c · Warm Amber #d97706',
    swatches: ['#1e825c', '#d97706', '#ffffff'],
  },
  {
    id: 'editorial_minimal',
    nameId: 'Editorial Minimal',
    nameEn: 'Editorial Minimal',
    descId: 'Krem Gading #f7f6f1 · Hitam Arang #181818 · Cokelat Kayu #8a6546',
    descEn: 'Ivory Cream #f7f6f1 · Charcoal Black #181818 · Warm Wood #8a6546',
    swatches: ['#181818', '#8a6546', '#f7f6f1'],
  },
  {
    id: 'custom',
    nameId: 'Kustom Brand Sendiri',
    nameEn: 'Custom Brand Kit',
    descId: 'Pilih 2 warna utama + watermark @akun_anda (tersimpan otomatis di browser).',
    descEn: 'Pick 2 brand colors + custom @handle watermark (auto-saved locally).',
    swatches: ['#162447', '#c9a84c', '#f7f6f1'],
  },
  {
    id: 'organic_earth',
    nameId: 'Organic Earth-Tone (UMKM/Herbal/Kuliner)',
    nameEn: 'Organic Earth-Tone (UMKM/Herbal/Food)',
    descId: 'Krem #f6f1e7 · Kartu Sage #e6ece3 (radius 24px) · Hijau Hutan #1f3a2e · Terakota #c86d51',
    descEn: 'Warm Cream #f6f1e7 · Soft Sage Cards #e6ece3 (24px) · Forest #1f3a2e · Terracotta #c86d51',
    swatches: ['#1f3a2e', '#c86d51', '#e6ece3'],
  },
  {
    id: 'neo_brutalism',
    nameId: 'Neo-Brutalism Ringan (Promo/Prompt Pack)',
    nameEn: 'Light Neo-Brutalism (Promo/Prompt Pack)',
    descId: 'Kuning Pastel #fef6e4 · Kartu Putih border 3px #111827 + bayangan solid +6px · Biru Kobalt #2563eb',
    descEn: 'Pastel Yellow #fef6e4 · Crisp White Cards 3px #111827 + hard +6px shadow · Cobalt #2563eb',
    swatches: ['#fef6e4', '#2563eb', '#111827'],
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [10, 15, 30];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shiftHexColor(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r + delta)}${toHex(g + delta)}${toHex(b + delta)}`;
}

export function resolveBrandTheme(config?: BrandKitConfig): ResolvedBrandTheme {
  const preset = config?.presetId ?? 'lbp_official';

  if (preset === 'umkm_clean') {
    return {
      id: 'umkm_clean',
      nameId: 'UMKM Clean Light',
      nameEn: 'UMKM Clean Light',
      darkBg: '#1e825c',
      darkCard: '#176849',
      terminalBg: '#123d2d',
      accent: '#d97706',
      accentTextOnAccent: '#ffffff',
      textOnDark: '#ffffff',
      paperBg: '#ffffff',
      cardBg: '#ffffff',
      inactiveCard: '#eef4f1',
      ink: '#0f2920',
      mutedInk: '#4d665c',
      emerald: '#1e825c',
      crimson: '#e84c4c',
      watermark: config?.customWatermark?.trim() || '@learningbyprompting',
    };
  }

  if (preset === 'editorial_minimal') {
    return {
      id: 'editorial_minimal',
      nameId: 'Editorial Minimal',
      nameEn: 'Editorial Minimal',
      darkBg: '#181818',
      darkCard: '#242424',
      terminalBg: '#141414',
      accent: '#8a6546',
      accentTextOnAccent: '#ffffff',
      textOnDark: '#ffffff',
      paperBg: '#f7f6f1',
      cardBg: '#ffffff',
      inactiveCard: '#ece9e0',
      ink: '#181818',
      mutedInk: '#5e5a53',
      emerald: '#1e825c',
      crimson: '#c93b3b',
      watermark: config?.customWatermark?.trim() || '@learningbyprompting',
    };
  }

  if (preset === 'custom') {
    const primary = /^#[0-9a-f]{3,6}$/i.test(config?.customPrimary || '')
      ? config!.customPrimary
      : DEFAULT_BRAND_KIT_CONFIG.customPrimary;
    const accent = /^#[0-9a-f]{3,6}$/i.test(config?.customAccent || '')
      ? config!.customAccent
      : DEFAULT_BRAND_KIT_CONFIG.customAccent;
    const primaryLum = getRelativeLuminance(primary);
    const accentLum = getRelativeLuminance(accent);
    const wm = config?.customWatermark?.trim() || '@akun_anda';

    return {
      id: 'custom',
      nameId: 'Kustom Brand Sendiri',
      nameEn: 'Custom Brand Kit',
      darkBg: primary,
      darkCard: primaryLum < 0.25 ? shiftHexColor(primary, 16) : shiftHexColor(primary, -18),
      terminalBg: primaryLum < 0.2 ? shiftHexColor(primary, -8) : '#121826',
      accent,
      accentTextOnAccent: accentLum > 0.36 ? '#0a0f1e' : '#ffffff',
      textOnDark: primaryLum > 0.45 ? '#0a0f1e' : '#ffffff',
      paperBg: '#f7f6f1',
      cardBg: '#ffffff',
      inactiveCard: '#ece8df',
      ink: '#141824',
      mutedInk: '#545b6b',
      emerald: '#1e825c',
      crimson: '#e84c4c',
      watermark: wm,
    };
  }

  if (preset === 'organic_earth') {
    return {
      id: 'organic_earth',
      nameId: 'Organic Earth-Tone (UMKM/Herbal/Kuliner)',
      nameEn: 'Organic Earth-Tone (UMKM/Herbal/Food)',
      darkBg: '#1f3a2e',
      darkCard: '#284a3b',
      terminalBg: '#193026',
      accent: '#c86d51',
      accentTextOnAccent: '#ffffff',
      textOnDark: '#f6f1e7',
      paperBg: '#f6f1e7',
      cardBg: '#e6ece3',
      inactiveCard: '#dce4d8',
      ink: '#1f3a2e',
      mutedInk: '#4d675b',
      emerald: '#1e825c',
      crimson: '#c84b3e',
      watermark: config?.customWatermark?.trim() || '@learningbyprompting',
      cardRadius: 24,
    };
  }

  if (preset === 'neo_brutalism') {
    return {
      id: 'neo_brutalism',
      nameId: 'Neo-Brutalism Ringan (Promo/Prompt Pack)',
      nameEn: 'Light Neo-Brutalism (Promo/Prompt Pack)',
      darkBg: '#111827',
      darkCard: '#1f2937',
      terminalBg: '#111827',
      accent: '#2563eb',
      accentTextOnAccent: '#ffffff',
      textOnDark: '#ffffff',
      paperBg: '#fef6e4',
      cardBg: '#ffffff',
      inactiveCard: '#f4ebd4',
      ink: '#111827',
      mutedInk: '#4b5563',
      emerald: '#1e825c',
      crimson: '#e84c4c',
      watermark: config?.customWatermark?.trim() || '@learningbyprompting',
      cardRadius: 12,
      cardBorderWidth: 3,
      cardBorderColor: '#111827',
      cardHardShadowOffset: 6,
      cardHardShadowColor: '#111827',
    };
  }

  return {
    id: 'lbp_official',
    nameId: 'LBP Official (Default)',
    nameEn: 'LBP Official (Default)',
    darkBg: '#0a0f1e',
    darkCard: '#131a2e',
    terminalBg: '#0d1324',
    accent: '#c9a84c',
    accentTextOnAccent: '#0a0f1e',
    textOnDark: '#ffffff',
    paperBg: '#f4f1ea',
    cardBg: '#ffffff',
    inactiveCard: '#ebe5d8',
    ink: '#0a0f1e',
    mutedInk: '#545b6b',
    emerald: '#1e825c',
    crimson: '#e84c4c',
    watermark: '@learningbyprompting',
  };
}

export function loadBrandKitFromStorage(): BrandKitConfig {
  if (typeof window === 'undefined') return DEFAULT_BRAND_KIT_CONFIG;
  try {
    const raw = window.localStorage.getItem(BRAND_KIT_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_KIT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<BrandKitConfig>;
    const validPreset: BrandKitPresetId =
      parsed.presetId === 'umkm_clean' ||
      parsed.presetId === 'editorial_minimal' ||
      parsed.presetId === 'custom' ||
      parsed.presetId === 'organic_earth' ||
      parsed.presetId === 'neo_brutalism' ||
      parsed.presetId === 'lbp_official'
        ? parsed.presetId
        : 'lbp_official';
    return {
      presetId: validPreset,
      customPrimary: parsed.customPrimary || DEFAULT_BRAND_KIT_CONFIG.customPrimary,
      customAccent: parsed.customAccent || DEFAULT_BRAND_KIT_CONFIG.customAccent,
      customWatermark: parsed.customWatermark || DEFAULT_BRAND_KIT_CONFIG.customWatermark,
    };
  } catch {
    return DEFAULT_BRAND_KIT_CONFIG;
  }
}

export function persistBrandKitToStorage(cfg: BrandKitConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota or iframe restrictions
  }
}

export type TimelineSegmentKind =
  | 'hook'
  | 'wipe_in'
  | 'block'
  | 'chapter'
  | 'outro'
  | 'product_hook'
  | 'product_slide'
  | 'product_intro'
  | 'product_decode'
  | 'product_showcase'
  | 'product_upgrade'
  | 'product_outro';

export interface TimelineSegment {
  id: string;
  kind: TimelineSegmentKind;
  startSec: number;
  endSec: number;
  label: string;
  /** Index into script.blocks when kind === 'block' */
  blockIndex?: number;
  block?: ScriptBlock;
  /** Photo slide index for Product/Affiliate multi-slide mode */
  photoIndex?: number;
  /** Resolved motion graphic component from the 16-component LBP library */
  motionComponent?: MotionComponentId;
  /** Resolved Foley audio sync profile */
  foleyProfile?: FoleySyncProfile;
  /** True when segment triggers a strict 0.35s True-Silence Drop (HENING: or Auto-Sync prohibition) */
  hasAutoSilenceDrop?: boolean;
  /** Human-readable label of the selected motion component */
  motionLabel?: string;
  /** Chapter number (1-based) when kind === 'chapter' */
  chapterNumber?: number;
  chapterTitle?: string;
}

export interface TimelinePlan {
  totalDurationSec: number;
  totalFrames: number;
  fps: number;
  segments: TimelineSegment[];
  hasChapters: boolean;
  /** Exact 0.35s True-Silence Drop windows for HENING: & Auto-Sync warning blocks */
  silenceDrops: Array<{ startSec: number; endSec: number; blockId: string }>;
}

export const BRAND_COLORS = {
  navy: '#0a0f1e',
  navyCard: '#131a2e',
  terminalBg: '#0d1324',
  gold: '#c9a84c',
  white: '#ffffff',
  paper: '#f4f1ea',
  inactiveCard: '#ebe5d8',
  ink: '#0a0f1e',
  mutedInk: '#545b6b',
  emerald: '#1e825c',
  crimson: '#e84c4c',
} as const;

export const VIDEO_SPEC = {
  fps: 30,
  sampleRate: 48000,
  brandHandle: '@learningbyprompting',
  heningDropSec: 0.35,
  ratios: {
    '9:16': {
      id: '9:16' as AspectRatioId,
      label: '9:16 Vertikal (Reels / Shorts)',
      shortLabel: '9:16 Reels',
      width: 1080,
      height: 1920,
      coverWidth: 1080,
      coverHeight: 1350,
      coverLabel: 'Cover 4:5 (1080×1350 PNG)',
      safeX: 110,
      safeMaxX: 900,
      safeWidth: 790,
      voSafeTop: 1280,
      voSafeBottom: 1650,
      footerY: 1760,
    },
    '16:9': {
      id: '16:9' as AspectRatioId,
      label: '16:9 Widescreen (YouTube Long)',
      shortLabel: '16:9 YouTube',
      width: 1920,
      height: 1080,
      coverWidth: 1920,
      coverHeight: 1080,
      coverLabel: 'Thumbnail 16:9 (1920×1080 PNG)',
      safeX: 120,
      safeMaxX: 1800,
      safeWidth: 1680,
      voSafeTop: 880,
      voSafeBottom: 1015,
      footerY: 74, // Top-right safe corner on 16:9 (never bottom-right)
    },
  },
} as const;

export interface DurationPresetMeta {
  id: DurationPresetId;
  label: string;
  shortLabel: string;
  seconds: number | null;
}

export const DURATION_PRESETS: DurationPresetMeta[] = [
  { id: 'auto', label: 'Otomatis Sesuai Naskah (~2.5–3.5d/blok)', shortLabel: 'Otomatis', seconds: null },
  { id: '15', label: '15 dtk — Fast Loop', shortLabel: '15 dtk', seconds: 15 },
  { id: '30', label: '30 dtk — Reels Padat', shortLabel: '30 dtk', seconds: 30 },
  { id: '60', label: '60 dtk — Deep Dive 1 Menit', shortLabel: '60 dtk', seconds: 60 },
  { id: '180', label: '3 mnt — Edukasi Menengah (180 dtk)', shortLabel: '3 mnt', seconds: 180 },
  { id: '300', label: '5 mnt — YouTube / Longform (300 dtk)', shortLabel: '5 mnt', seconds: 300 },
];

export interface ArchetypeMeta {
  id: MotionArchetypeId;
  nameId: string;
  nameEn: string;
  descId: string;
  descEn: string;
}

export const ARCHETYPE_OPTIONS: ArchetypeMeta[] = [
  {
    id: 'AUTO',
    nameId: 'Auto-Sync Cerdas (Rekomendasi)',
    nameEn: 'Smart Auto-Sync (Recommended)',
    descId: 'Membaca isi tiap adegan secara otomatis untuk memilih komponen gerak dari 16 library LBP + audio Foley yang paling sinkron.',
    descEn: 'Analyzes each scene line automatically to pair the ideal LBP motion component (16 library) with synced Foley audio.',
  },
  {
    id: 'A',
    nameId: 'Archetype A · Myth-Busting & Koreksi',
    nameEn: 'Archetype A · Myth-Busting & Correction',
    descId: 'Hero Capacity Gauge 92px, Dim-and-Overlay Tilted Badges (-2°..+2°), dan Coretan "BUKAN INI" + Stempel -7°.',
    descEn: '92px Hero Capacity Gauge, Dim-and-Overlay Tilted Badges (-2°..+2°), and "BUKAN INI" Strike + -7° Stamp Slam.',
  },
  {
    id: 'B',
    nameId: 'Archetype B · Data, Kecepatan & Efisiensi',
    nameEn: 'Archetype B · Data, Speed & Efficiency',
    descId: '24-Hour Time-Block Bar, Search-to-Counter Flip, Circular Ring Gauge (Boros→Hemat), dan Stepped Bar Chart 4 tingkat.',
    descEn: '24-Hour Time-Block Bar, Search-to-Counter Flip, Circular Ring Gauge (Dual-State), and 4-tier Stepped Bar Chart.',
  },
  {
    id: 'C',
    nameId: 'Archetype C · Perbandingan Before vs After',
    nameEn: 'Archetype C · Comparison Before vs After',
    descId: 'Dual-Lane Speed Race, Kinetic Gold-Dot UI Toggle Switch, Vertical Wipe Slider, dan Dual-Card Reveal berbingkai emas.',
    descEn: 'Dual-Lane Speed Race, Kinetic Gold-Dot UI Toggle Switch, Vertical Wipe Slider, and Gold-Framed Dual-Card Reveal.',
  },
  {
    id: 'D',
    nameId: 'Archetype D · Prompt Step-by-Step & UI Demo',
    nameEn: 'Archetype D · Step-by-Step Prompt & UI Demo',
    descId: 'Borderless Card + Pin-Dot, Terminal Ketik [variabel], Card Fan-Out, Shortcut Ctrl+K, dan AI Workspace Stepper + Bento 2×2.',
    descEn: 'Borderless Card + Pin-Dot, Typing Terminal [variables], Card Fan-Out, Ctrl+K Switcher, and Workspace Stepper + 2×2 Bento.',
  },
];

export const HOOK_JARGON_RULES: JargonRule[] = [
  { term: 'LLM', pattern: /\bllm(?:s)?\b/gi, suggestion: 'AI' },
  { term: 'Orchestrator', pattern: /\borchestrator(?:s)?\b/gi, suggestion: 'pengatur alur' },
  { term: 'Multi-Agent', pattern: /\bmulti[\s-]?agent(?:s)?\b/gi, suggestion: 'tim AI terbagi' },
  { term: 'Benchmark', pattern: /\bbenchmark(?:s|ing)?\b/gi, suggestion: 'uji banding' },
];

export function checkHookJargon(hookText: string): JargonMatch[] {
  const matches: JargonMatch[] = [];
  for (const rule of HOOK_JARGON_RULES) {
    const found = hookText.match(rule.pattern);
    if (found && found.length > 0) {
      matches.push({
        term: rule.term,
        matchedText: found[0],
        suggestion: rule.suggestion,
      });
    }
  }
  return matches;
}

export function replaceHookJargon(hookText: string): string {
  let result = hookText;
  for (const rule of HOOK_JARGON_RULES) {
    result = result.replace(rule.pattern, rule.suggestion);
  }
  return result;
}

export function slugifyFilename(text: string, fallback: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 38);
  return cleaned || fallback;
}

export function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  if (mins > 0) {
    return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
  }
  return `${rem.toFixed(2)}d`;
}

function cleanMarkdownLine(line: string): string {
  return line
    .trim()
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-•*]\s+/, '')
    .replace(/^\d+[\.\)]\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .trim();
}

export function parseBodyBlockLine(rawLine: string, idx: number): ScriptBlock {
  const cleaned = cleanMarkdownLine(rawLine);
  const id = `blk-${idx + 1}`;

  // PROMPT: teks
  const promptMatch = cleaned.match(/^PROMPT\s*:\s*(.+)$/i);
  if (promptMatch) {
    return {
      id,
      kind: 'prompt',
      rawLine: cleaned,
      primary: promptMatch[1].trim(),
    };
  }

  // VS: teks salah | teks benar
  const vsMatch = cleaned.match(/^VS\s*:\s*(.+)$/i);
  if (vsMatch) {
    const parts = vsMatch[1].split('|').map((p) => p.trim());
    return {
      id,
      kind: 'vs',
      rawLine: cleaned,
      primary: parts[0] || 'Instruksi acak tanpa batasan',
      secondary: parts[1] || 'Pola terstruktur dengan konteks dan format jelas',
    };
  }

  // ANGKA: 96% | LEBIH RELEVAN
  const angkaMatch = cleaned.match(/^ANGKA\s*:\s*(.+)$/i);
  if (angkaMatch) {
    const parts = angkaMatch[1].split('|').map((p) => p.trim());
    return {
      id,
      kind: 'angka',
      rawLine: cleaned,
      primary: parts[0] || '96%',
      secondary: parts[1] || 'LEBIH RELEVAN',
    };
  }

  // HENING: teks klimaks
  const heningMatch = cleaned.match(/^HENING\s*:\s*(.+)$/i);
  if (heningMatch) {
    return {
      id,
      kind: 'hening',
      rawLine: cleaned,
      primary: heningMatch[1].trim(),
    };
  }

  // Regular step line (strip optional "Langkah X:" prefix)
  const stepText = cleaned.replace(/^(?:langkah\s*\d+|step\s*\d+|poin\s*\d+)\s*[:\-–—]\s*/i, '').trim();
  return {
    id,
    kind: 'step',
    rawLine: cleaned,
    primary: stepText || cleaned,
  };
}

/**
 * Parses a single text block (from Quick Paste or uploaded .txt/.md) into a structured StudioScript:
 * - Optional TAG: line sets Tag Pill
 * - Line 1 = Hook
 * - Line 2 = Konsep
 * - Middle lines = Dynamic blocks (step, PROMPT:, VS:, ANGKA:, HENING:)
 * - Last line = CTA
 */
export function parseSingleScriptText(raw: string, fallbackTag = 'STUDI KASUS · LBP'): StudioScript {
  const rawLines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^<!--.*-->$/.test(l));

  let tagPill = fallbackTag;
  const contentLines: string[] = [];

  for (const line of rawLines) {
    // Support both "#TAG: ..." and "TAG: ..." / "PILL: ..." / "KATEGORI: ..."
    const tagMatch = line.match(/^#?\s*(?:TAG|PILL|KATEGORI)\s*[:\-]\s*(.+)$/i);
    if (tagMatch) {
      const cleanedTag = tagMatch[1].trim().toUpperCase();
      tagPill = cleanedTag === 'POLA PROMPTING V2' ? 'STUDI KASUS · LBP' : cleanedTag;
    } else {
      contentLines.push(line);
    }
  }

  const stripRole = (s: string, pattern: RegExp) => cleanMarkdownLine(s).replace(pattern, '').trim();

  if (contentLines.length === 0) {
    return {
      tagPill,
      hook: 'Kenapa jawaban AI sering terasa hambar padahal prompt sudah panjang?',
      konsep: 'Bukan panjang kalimatnya, melainkan urutan kendali yang kamu tulis.',
      blocks: [
        parseBodyBlockLine('ANGKA: 96% | LEBIH RELEVAN', 0),
        parseBodyBlockLine('PROMPT: Bertindaklah sebagai [peran] dan susun [format] untuk [audiens].', 1),
      ],
      cta: 'Ambil templat lengkapnya langsung di kolom caption.',
    };
  }

  const hook = stripRole(contentLines[0], /^hook\s*[:\-–—]\s*/i);
  const konsep =
    contentLines.length >= 2
      ? stripRole(contentLines[1], /^konsep\s*[:\-–—]\s*/i)
      : 'Kerangka kerja singkat untuk hasil prompt yang langsung siap pakai.';

  let cta = 'Simpan panduan ini dan cek templat lengkap di caption.';
  let middleLines: string[] = [];

  if (contentLines.length >= 4) {
    cta = stripRole(contentLines[contentLines.length - 1], /^(?:cta|outro)\s*[:\-–—]\s*/i);
    middleLines = contentLines.slice(2, contentLines.length - 1);
  } else if (contentLines.length === 3) {
    middleLines = [contentLines[2]];
  } else {
    middleLines = ['Tulis konteks, peran, dan batas hasil dalam 3 baris terpisah.'];
  }

  const blocks = middleLines.map((line, idx) => parseBodyBlockLine(line, idx));

  return {
    tagPill,
    hook,
    konsep,
    blocks: blocks.length > 0 ? blocks : [parseBodyBlockLine('Susun instruksi secara bertahap.', 0)],
    cta,
  };
}

/**
 * Serializes a StudioScript back into clean line-based Quick Paste format.
 */
export function serializeScriptToText(script: StudioScript): string {
  const lines: string[] = [];
  if (script.tagPill.trim()) {
    lines.push(`TAG: ${script.tagPill.trim().toUpperCase()}`);
  }
  lines.push(script.hook.trim());
  lines.push(script.konsep.trim());
  for (const blk of script.blocks) {
    if (blk.kind === 'prompt') {
      lines.push(`PROMPT: ${blk.primary}`);
    } else if (blk.kind === 'vs') {
      lines.push(`VS: ${blk.primary} | ${blk.secondary || ''}`);
    } else if (blk.kind === 'angka') {
      lines.push(`ANGKA: ${blk.primary} | ${blk.secondary || ''}`);
    } else if (blk.kind === 'hening') {
      lines.push(`HENING: ${blk.primary}`);
    } else {
      lines.push(blk.primary);
    }
  }
  lines.push(script.cta.trim());
  return lines.join('\n');
}

/**
 * Parses bulk text separated by "---" into BatchScriptItem[].
 */
export function parseBulkScriptsText(raw: string, defaultTag = 'STUDI KASUS · LBP'): BatchScriptItem[] {
  const segments = raw
    .split(/\n\s*---+\s*\n|^---+\s*$/m)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return segments.map((seg, idx) => {
    const script = parseSingleScriptText(seg, defaultTag);
    return {
      index: idx + 1,
      slug: `${String(idx + 1).padStart(2, '0')}-${slugifyFilename(script.hook, `video-${idx + 1}`)}`,
      rawText: seg,
      script,
      qcIssues: checkHookJargon(script.hook),
    };
  });
}

/** Simple RFC-4180 aware CSV row parser */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && next === '\n') i++;
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export interface UploadedFileResult {
  mode: 'single' | 'batch';
  singleText?: string;
  batchText?: string;
  itemCount: number;
  summary: string;
}

/**
 * Unified zero-typing uploader for .txt, .md, .json, and .csv files.
 * Automatically detects single script vs weekly multi-script batch!
 */
export function parseUploadedScriptFile(fileName: string, content: string): UploadedFileResult {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const trimmed = content.trim();

  if (!trimmed) {
    throw new Error('File naskah kosong. Pastikan file berisi minimal 3 baris teks.');
  }

  // 1. JSON Format
  if (ext === 'json') {
    const parsed = JSON.parse(trimmed) as unknown;
    const toTextFromObj = (obj: Record<string, unknown>): string => {
      const lines: string[] = [];
      const tag = obj.tagPill ?? obj.tag ?? obj.kategori;
      if (typeof tag === 'string' && tag.trim()) lines.push(`TAG: ${tag.trim()}`);
      if (typeof obj.hook === 'string') lines.push(obj.hook.trim());
      if (typeof obj.konsep === 'string') lines.push(obj.konsep.trim());
      const bodyArr = obj.blocks ?? obj.steps ?? obj.adegan ?? obj.lines;
      if (Array.isArray(bodyArr)) {
        for (const item of bodyArr) {
          if (typeof item === 'string') {
            lines.push(item.trim());
          } else if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            const kind = String(rec.kind ?? rec.type ?? 'step').toLowerCase();
            const primary = String(rec.primary ?? rec.text ?? rec.value ?? '').trim();
            const secondary = String(rec.secondary ?? rec.label ?? rec.after ?? '').trim();
            if (kind === 'prompt') lines.push(`PROMPT: ${primary}`);
            else if (kind === 'vs') lines.push(`VS: ${primary} | ${secondary}`);
            else if (kind === 'angka') lines.push(`ANGKA: ${primary} | ${secondary}`);
            else if (kind === 'hening') lines.push(`HENING: ${primary}`);
            else if (primary) lines.push(primary);
          }
        }
      }
      if (typeof obj.cta === 'string') lines.push(obj.cta.trim());
      return lines.join('\n');
    };

    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).scripts)
      ? ((parsed as Record<string, unknown>).scripts as unknown[])
      : null;

    if (list && list.length > 1) {
      const blocks = list
        .map((entry) => {
          if (typeof entry === 'string') return entry.trim();
          if (Array.isArray(entry)) return entry.map(String).join('\n');
          if (entry && typeof entry === 'object') return toTextFromObj(entry as Record<string, unknown>);
          return '';
        })
        .filter(Boolean);
      return {
        mode: 'batch',
        batchText: blocks.join('\n---\n'),
        itemCount: blocks.length,
        summary: `JSON mingguan dimuat (${blocks.length} naskah) ke Tab Bulk Batching.`,
      };
    }

    const singleObj =
      list && list.length === 1
        ? list[0]
        : parsed;

    const singleText =
      typeof singleObj === 'string'
        ? singleObj
        : Array.isArray(singleObj)
        ? singleObj.map(String).join('\n')
        : singleObj && typeof singleObj === 'object'
        ? toTextFromObj(singleObj as Record<string, unknown>)
        : trimmed;

    return {
      mode: 'single',
      singleText,
      itemCount: 1,
      summary: `JSON satuan "${fileName}" berhasil diterapkan ke editor.`,
    };
  }

  // 2. CSV Format
  if (ext === 'csv') {
    const rows = parseCsvRows(trimmed);
    if (rows.length === 0) {
      throw new Error('File CSV tidak memiliki baris data.');
    }
    const headers = rows[0].map((h) => h.toLowerCase());
    const hasHeader = headers.some((h) => ['hook', 'konsep', 'cta', 'tag', 'baris', 'steps'].includes(h));
    const dataRows = hasHeader ? rows.slice(1) : rows;

    const scriptsFromRows = dataRows
      .map((r) => {
        if (hasHeader) {
          const getCol = (names: string[]) => {
            const idx = headers.findIndex((h) => names.includes(h));
            return idx >= 0 ? (r[idx] || '').trim() : '';
          };
          const lines: string[] = [];
          const tag = getCol(['tag', 'tagpill', 'kategori']);
          if (tag) lines.push(`TAG: ${tag}`);
          const hook = getCol(['hook', 'pembuka']);
          const konsep = getCol(['konsep', 'utama']);
          const cta = getCol(['cta', 'outro', 'penutup']);
          if (hook) lines.push(hook);
          if (konsep) lines.push(konsep);

          // Collect steps from either a "steps/blocks" column separated by ";" or newline, or numbered columns
          const stepsCombined = getCol(['steps', 'blocks', 'adegan', 'isi']);
          if (stepsCombined) {
            stepsCombined
              .split(/\n|;;/)
              .map((s) => s.trim())
              .filter(Boolean)
              .forEach((s) => lines.push(s));
          } else {
            headers.forEach((h, i) => {
              if (!['tag', 'tagpill', 'kategori', 'hook', 'pembuka', 'konsep', 'utama', 'cta', 'outro', 'penutup'].includes(h)) {
                if (r[i]?.trim()) lines.push(r[i].trim());
              }
            });
          }
          if (cta) lines.push(cta);
          return lines.join('\n');
        }
        return r.filter(Boolean).join('\n');
      })
      .filter(Boolean);

    if (scriptsFromRows.length > 1) {
      return {
        mode: 'batch',
        batchText: scriptsFromRows.join('\n---\n'),
        itemCount: scriptsFromRows.length,
        summary: `CSV mingguan dimuat (${scriptsFromRows.length} naskah) ke Tab Bulk Batching.`,
      };
    }

    return {
      mode: 'single',
      singleText: scriptsFromRows[0] || trimmed,
      itemCount: 1,
      summary: `CSV satuan "${fileName}" berhasil diterapkan ke editor.`,
    };
  }

  // 3. TXT / MD Format (auto-detect "---" separator for weekly batch)
  const hasBatchSeparator = /\n\s*---+\s*\n/.test(trimmed);
  if (hasBatchSeparator) {
    const items = parseBulkScriptsText(trimmed);
    if (items.length > 1) {
      return {
        mode: 'batch',
        batchText: trimmed,
        itemCount: items.length,
        summary: `File mingguan "${fileName}" (${items.length} naskah) otomatis masuk ke Tab Bulk Batching.`,
      };
    }
  }

  return {
    mode: 'single',
    singleText: trimmed,
    itemCount: 1,
    summary: `File satuan "${fileName}" otomatis mengisi adegan di Tab Satuan.`,
  };
}

export interface ResolvedBlockMotion {
  motionComponent: MotionComponentId;
  foleyProfile: FoleySyncProfile;
  hasAutoSilenceDrop: boolean;
  motionLabel: string;
}

const ARCHETYPE_ROTATION: Record<Exclude<MotionArchetypeId, 'AUTO'>, MotionComponentId[]> = {
  A: ['a_hero_capacity_gauge', 'a_dim_overlay_badges', 'a_wrong_strikethrough_stamp'],
  B: ['b_timeblock_24h', 'b_search_counter_flip', 'b_ring_gauge_meter', 'b_stepped_bar_chart'],
  C: ['c_dual_lane_race', 'c_kinetic_gold_toggle', 'c_vertical_wipe_slider', 'c_dual_card_reveal'],
  D: ['d_borderless_pindot', 'd_prompt_terminal', 'd_card_fanout', 'd_keyboard_shortcut', 'd_workspace_bento'],
};

const RE_PROHIBITION_DANGER = /\b(jangan|salah|stop|bocor|gagal|hindari|bahaya|keliru|boros|rugi|fatal|buang|berhenti|mitos)\b/i;
const RE_COMPARISON = /\b(vs\.?|dibanding(?:kan)?|sebelum|alih-alih|daripada|beda(?:nya)?|lama.*baru|sebelum.*sesudah)\b/i;
const RE_SPEED_TIME = /\b(cepat|lambat|menit|mnt|detik|dtk|hemat|waktu|balap|kecepatan|jam)\b/i;
const RE_TIMEBLOCK_24H = /\b(24\s*jam|jadwal|blok\s*waktu|harian|seharian|jam\s*kerja)\b/i;
const RE_METRIC_NUMBER = /(\d+(?:[.,]\d+)?\s*(%|x|kali|menit|mnt|detik|dtk|jam|hari|minggu)|rp\.?\s*\d+)/i;
const RE_PROMPT_CMD = /(\[[^\]]+\]|\b(prompt|ketik|tulis|salin|paste|perintah|template|templat)\b)/i;
const RE_SHORTCUT = /\b(ctrl|cmd|shortcut|pintasan|tombol\s*cepat|ctrl\s*\+\s*k)\b/i;
const RE_TOGGLE = /\b(aktifkan|nyalakan|saklar|toggle|switch|mode\s*aktif|otomatis)\b/i;
const RE_BENTO_FLOW = /\b(workspace|sistem|alur|bento|modul|tahap|fase|komponen|kerangka)\b/i;

function getComponentLabel(id: MotionComponentId): string {
  return MOTION_COMPONENT_CATALOG.find((c) => c.id === id)?.nameId ?? id;
}

/**
 * Smart Content-to-Motion & Foley Sync Engine:
 * Reads each scene block and deterministically assigns the most synchronized
 * LBP motion component (from the 16-component library) + matching Foley audio profile.
 */
export function resolveMotionAndFoley(
  block: ScriptBlock,
  blockIdx: number,
  archetypeMode: MotionArchetypeId = 'AUTO',
  usedPrev?: MotionComponentId
): ResolvedBlockMotion {
  const combinedText = `${block.primary} ${block.secondary || ''}`.trim();

  // 1. Explicit semantic markers always get priority synced components
  if (block.kind === 'hening') {
    const isDanger = RE_PROHIBITION_DANGER.test(combinedText);
    const comp: MotionComponentId = isDanger ? 'a_wrong_strikethrough_stamp' : 'a_dim_overlay_badges';
    return {
      motionComponent: comp,
      foleyProfile: 'warning_drop',
      hasAutoSilenceDrop: true,
      motionLabel: `Hening 0.35d → ${getComponentLabel(comp)}`,
    };
  }

  if (block.kind === 'prompt') {
    const comp: MotionComponentId = RE_SHORTCUT.test(combinedText)
      ? 'd_keyboard_shortcut'
      : 'd_prompt_terminal';
    return {
      motionComponent: comp,
      foleyProfile: 'prompt_type',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  if (block.kind === 'vs') {
    let comp: MotionComponentId;
    if (RE_SPEED_TIME.test(combinedText)) {
      comp = 'c_dual_lane_race';
    } else if (usedPrev === 'c_dual_card_reveal') {
      comp = 'c_vertical_wipe_slider';
    } else if (blockIdx % 3 === 1) {
      comp = 'c_vertical_wipe_slider';
    } else {
      comp = 'c_dual_card_reveal';
    }
    return {
      motionComponent: comp,
      foleyProfile: 'comparison_wipe',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  if (block.kind === 'angka') {
    let comp: MotionComponentId;
    if (RE_TIMEBLOCK_24H.test(combinedText)) {
      comp = 'b_timeblock_24h';
    } else if (/%/.test(block.primary) && /boros|hemat|efisien|revisi|hemat|waktu/i.test(combinedText)) {
      comp = 'b_ring_gauge_meter';
    } else if (/\d+\s*x\b|kali|cepat/i.test(combinedText)) {
      comp = 'b_stepped_bar_chart';
    } else if (usedPrev === 'a_hero_capacity_gauge') {
      comp = 'b_search_counter_flip';
    } else {
      comp = 'a_hero_capacity_gauge';
    }
    return {
      motionComponent: comp,
      foleyProfile: 'metric_pop',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  // 2. Manual Archetype A/B/C/D override rotates cleanly across that Archetype's full component suite
  if (archetypeMode !== 'AUTO') {
    const pool = ARCHETYPE_ROTATION[archetypeMode];
    const comp = pool[blockIdx % pool.length];
    const foleyProfile: FoleySyncProfile =
      comp === 'a_wrong_strikethrough_stamp'
        ? 'warning_drop'
        : comp === 'd_prompt_terminal' || comp === 'd_keyboard_shortcut'
        ? 'prompt_type'
        : comp === 'c_dual_lane_race' || comp === 'c_vertical_wipe_slider' || comp === 'c_dual_card_reveal'
        ? 'comparison_wipe'
        : comp === 'c_kinetic_gold_toggle'
        ? 'toggle_snap'
        : comp.startsWith('b_') || comp === 'a_hero_capacity_gauge'
        ? 'metric_pop'
        : 'editorial_step';
    return {
      motionComponent: comp,
      foleyProfile,
      hasAutoSilenceDrop: comp === 'a_wrong_strikethrough_stamp',
      motionLabel: getComponentLabel(comp),
    };
  }

  // 3. Smart Auto-Sync Engine (Default) for natural-language lines
  // Rule A: Prohibition / Danger ("Jangan", "Salah", "Stop", "Bocor", "Gagal") -> 0.35s True-Silence Drop + Thud + Stamp/Strike
  if (RE_PROHIBITION_DANGER.test(combinedText)) {
    const comp: MotionComponentId =
      usedPrev === 'a_wrong_strikethrough_stamp'
        ? 'a_dim_overlay_badges'
        : 'a_wrong_strikethrough_stamp';
    return {
      motionComponent: comp,
      foleyProfile: 'warning_drop',
      hasAutoSilenceDrop: true,
      motionLabel: `Auto-Hening 0.35d · ${getComponentLabel(comp)}`,
    };
  }

  // Rule B: Comparison ("vs", "dibanding", "sebelum") -> Dual-Lane Race / Vertical Wipe / Dual-Card + Whoosh
  if (RE_COMPARISON.test(combinedText)) {
    const comp: MotionComponentId = RE_SPEED_TIME.test(combinedText)
      ? 'c_dual_lane_race'
      : usedPrev === 'c_vertical_wipe_slider'
      ? 'c_dual_card_reveal'
      : 'c_vertical_wipe_slider';
    return {
      motionComponent: comp,
      foleyProfile: 'comparison_wipe',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  // Rule C: Prompt / Command / Shortcut ("[...]", "ketik", "tulis", "Ctrl+K") -> Terminal / Shortcut + Keypress
  if (RE_SHORTCUT.test(combinedText)) {
    return {
      motionComponent: 'd_keyboard_shortcut',
      foleyProfile: 'prompt_type',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel('d_keyboard_shortcut'),
    };
  }
  if (RE_PROMPT_CMD.test(combinedText)) {
    const comp: MotionComponentId =
      usedPrev === 'd_prompt_terminal' ? 'd_borderless_pindot' : 'd_prompt_terminal';
    return {
      motionComponent: comp,
      foleyProfile: 'prompt_type',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  // Rule D: Numbers / Percent / Duration / Rupiah ("96%", "15 menit", "3x", "24 jam", "Rp")
  if (RE_TIMEBLOCK_24H.test(combinedText)) {
    return {
      motionComponent: 'b_timeblock_24h',
      foleyProfile: 'metric_pop',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel('b_timeblock_24h'),
    };
  }
  if (RE_METRIC_NUMBER.test(combinedText)) {
    let comp: MotionComponentId;
    if (/\d+\s*(menit|mnt|detik|dtk)/i.test(combinedText)) {
      comp = usedPrev === 'c_dual_lane_race' ? 'b_ring_gauge_meter' : 'c_dual_lane_race';
    } else if (/%/.test(combinedText)) {
      comp = usedPrev === 'b_ring_gauge_meter' ? 'a_hero_capacity_gauge' : 'b_ring_gauge_meter';
    } else if (/rp\.?\s*\d+/i.test(combinedText)) {
      comp = 'b_search_counter_flip';
    } else {
      comp = usedPrev === 'b_stepped_bar_chart' ? 'b_search_counter_flip' : 'b_stepped_bar_chart';
    }
    return {
      motionComponent: comp,
      foleyProfile: comp === 'c_dual_lane_race' ? 'comparison_wipe' : 'metric_pop',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  // Rule E: Toggle / Mode Switch / Workspace Bento / Anti-Monotone Editorial Rotation
  if (RE_TOGGLE.test(combinedText)) {
    return {
      motionComponent: 'c_kinetic_gold_toggle',
      foleyProfile: 'toggle_snap',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel('c_kinetic_gold_toggle'),
    };
  }
  if (RE_BENTO_FLOW.test(combinedText)) {
    const comp: MotionComponentId =
      usedPrev === 'd_workspace_bento' ? 'd_card_fanout' : 'd_workspace_bento';
    return {
      motionComponent: comp,
      foleyProfile: 'editorial_step',
      hasAutoSilenceDrop: false,
      motionLabel: getComponentLabel(comp),
    };
  }

  // Anti-monotone curated fallback cycle across remaining tactile components
  const editorialCycle: MotionComponentId[] = [
    'd_borderless_pindot',
    'd_card_fanout',
    'd_workspace_bento',
    'c_kinetic_gold_toggle',
    'a_dim_overlay_badges',
  ];
  let comp = editorialCycle[blockIdx % editorialCycle.length];
  if (comp === usedPrev) {
    comp = editorialCycle[(blockIdx + 1) % editorialCycle.length];
  }
  return {
    motionComponent: comp,
    foleyProfile: comp === 'c_kinetic_gold_toggle' ? 'toggle_snap' : 'editorial_step',
    hasAutoSilenceDrop: false,
    motionLabel: getComponentLabel(comp),
  };
}

/**
 * Builds the exact flexible TimelinePlan (15s to 300s or Auto ~2.5-3.5s/block).
 * Inserts Chapter Dividers automatically every 4-5 blocks whenever total duration > 30s.
 * Runs Smart Content-to-Motion & Foley Sync on every block.
 */
export function buildTimelinePlan(
  script: StudioScript,
  preset: DurationPresetId = 'auto'
): TimelinePlan {
  const fps = VIDEO_SPEC.fps;
  const blocks = script.blocks.length > 0 ? script.blocks : [parseBodyBlockLine('Susun instruksi secara terstruktur.', 0)];
  const archetypeMode: MotionArchetypeId = script.archetype ?? 'AUTO';

  // Base weights per block type (in auto mode: ~2.5 - 3.5s per block)
  const blockAutoSec = (blk: ScriptBlock): number => {
    switch (blk.kind) {
      case 'prompt':
        return 3.5;
      case 'hening':
        return 2.95;
      case 'vs':
        return 3.3;
      case 'angka':
        return 3.0;
      case 'step':
      default:
        return 2.9;
    }
  };

  const presetSeconds = DURATION_PRESETS.find((p) => p.id === preset)?.seconds ?? null;

  const hookDur = 2.6;
  const wipeDur = 0.3;
  // Outro ends cleanly 0.90s after the Button Tap at +0.65s (1.55s total outro, zero long silent tail)
  const outroDur = 1.55;

  const rawAutoBody = blocks.reduce((acc, b) => acc + blockAutoSec(b), 0);
  const autoTotal = hookDur + wipeDur + rawAutoBody + outroDur;
  const targetTotalSec = presetSeconds ?? Math.max(12, Math.round(autoTotal * 10) / 10);

  // Insert Chapter Dividers every 4 blocks whenever total duration > 30s
  const useChapters = targetTotalSec > 30;
  const chapterChunkSize = blocks.length >= 9 ? 5 : 4;
  const chapterIndices = new Set<number>();

  if (useChapters && blocks.length > chapterChunkSize) {
    for (let idx = chapterChunkSize; idx < blocks.length; idx += chapterChunkSize) {
      chapterIndices.add(idx);
    }
  } else if (useChapters && blocks.length >= 2) {
    const mid = Math.ceil(blocks.length / 2);
    if (mid > 0 && mid < blocks.length) {
      chapterIndices.add(mid);
    }
  }

  const chapterDur = targetTotalSec >= 180 ? 2.6 : 1.8;
  const totalChapterDur = chapterIndices.size * chapterDur;
  const bodyBudget = Math.max(4, targetTotalSec - hookDur - wipeDur - outroDur - totalChapterDur);
  const totalWeight = blocks.reduce((acc, b) => acc + blockAutoSec(b), 0) || 1;

  const segments: TimelineSegment[] = [];
  const silenceDrops: Array<{ startSec: number; endSec: number; blockId: string }> = [];

  let cursor = 0;

  // 1. Hook
  segments.push({
    id: 'seg-hook',
    kind: 'hook',
    startSec: cursor,
    endSec: cursor + hookDur,
    label: 'Hook Pembuka',
  });
  cursor += hookDur;

  // 2. Gold-Edge Curtain Wipe
  segments.push({
    id: 'seg-wipe',
    kind: 'wipe_in',
    startSec: cursor,
    endSec: cursor + wipeDur,
    label: 'Gold-Edge Wipe',
  });
  cursor += wipeDur;

  // 3. Body Blocks + Chapter Dividers + Smart Content-to-Motion Resolution
  let chapterCounter = 1;
  let lastMotionComp: MotionComponentId | undefined;

  blocks.forEach((blk, idx) => {
    if (chapterIndices.has(idx)) {
      chapterCounter += 1;
      const chTitle =
        blk.kind === 'prompt'
          ? 'PRAKTIK PROMPT LANGSUNG'
          : blk.kind === 'vs'
          ? 'PERBANDINGAN POLA KERJA'
          : blk.kind === 'angka'
          ? 'BUKTI DATA & DAMPAK'
          : blk.kind === 'hening'
          ? 'TITIK KLIMAKS'
          : `LANJUTAN · FASE 0${chapterCounter}`;

      segments.push({
        id: `seg-chapter-${chapterCounter}`,
        kind: 'chapter',
        startSec: cursor,
        endSec: cursor + chapterDur,
        label: `Bab 0${chapterCounter}`,
        chapterNumber: chapterCounter,
        chapterTitle: chTitle,
      });
      cursor += chapterDur;
    }

    const dur = (blockAutoSec(blk) / totalWeight) * bodyBudget;
    const startSec = cursor;
    const endSec = cursor + dur;

    const resolved = resolveMotionAndFoley(blk, idx, archetypeMode, lastMotionComp);
    lastMotionComp = resolved.motionComponent;

    const kindLabel =
      blk.kind === 'prompt'
        ? 'Prompt Terminal'
        : blk.kind === 'vs'
        ? 'Split VS'
        : blk.kind === 'angka'
        ? 'Hero Angka'
        : blk.kind === 'hening'
        ? 'Hening Klimaks'
        : `Langkah ${idx + 1}`;

    segments.push({
      id: `seg-${blk.id}`,
      kind: 'block',
      startSec,
      endSec,
      label: kindLabel,
      blockIndex: idx,
      block: blk,
      motionComponent: resolved.motionComponent,
      foleyProfile: resolved.foleyProfile,
      hasAutoSilenceDrop: resolved.hasAutoSilenceDrop,
      motionLabel: resolved.motionLabel,
    });

    if (resolved.hasAutoSilenceDrop || blk.kind === 'hening') {
      silenceDrops.push({
        startSec,
        endSec: Math.min(endSec, startSec + VIDEO_SPEC.heningDropSec),
        blockId: blk.id,
      });
    }

    cursor = endSec;
  });

  // 4. Attached Dark Outro
  segments.push({
    id: 'seg-outro',
    kind: 'outro',
    startSec: cursor,
    endSec: targetTotalSec,
    label: 'Dark Outro Loop',
  });

  return {
    totalDurationSec: targetTotalSec,
    totalFrames: Math.round(targetTotalSec * fps),
    fps,
    segments,
    hasChapters: chapterIndices.size > 0,
    silenceDrops,
  };
}

function stripVoPrefixes(text: string): string {
  return text
    .replace(/^(?:vo|voice\s*over|narasi|hook|konsep|cta|outro|prompt|vs|angka|hening)\s*[:\-–—]\s*/i, '')
    .replace(/\[\d{1,2}:\d{2}(?:[.,]\d{1,3})?\]/g, '')
    .replace(/\(\d{1,2}:\d{2}(?:[.,]\d{1,3})?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensureSentencePunctuation(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return '';
  return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

/**
 * Generates pure Voice-Over text with ZERO "VO:" prefix and ZERO timestamps,
 * ready for 1-click copy to any VO bot or export as pure .txt.
 */
export function generateCleanVoText(script: StudioScript, lang: 'id' | 'en' = 'id'): string {
  const paragraphs: string[] = [];
  const isEn = lang === 'en';
  const closingCta = isEn
    ? 'Check the caption or description below!'
    : 'Cek caption atau deskripsi ya!';

  const hook = ensureSentencePunctuation(stripVoPrefixes(script.hook));
  if (hook) paragraphs.push(hook);

  const konsep = ensureSentencePunctuation(stripVoPrefixes(script.konsep));
  if (konsep) paragraphs.push(konsep);

  for (const blk of script.blocks) {
    if (blk.kind === 'vs') {
      const left = stripVoPrefixes(blk.primary);
      const right = stripVoPrefixes(blk.secondary || '');
      const spoken = right
        ? isEn
          ? `Instead of ${left.charAt(0).toLowerCase() + left.slice(1)}, use this pattern: ${right}`
          : `Alih-alih ${left.charAt(0).toLowerCase() + left.slice(1)}, gunakan pola ini: ${right}`
        : left;
      paragraphs.push(ensureSentencePunctuation(spoken));
    } else if (blk.kind === 'angka') {
      const num = stripVoPrefixes(blk.primary);
      const desc = stripVoPrefixes(blk.secondary || '');
      const spoken = desc ? `${num} ${desc.toLowerCase()}` : num;
      paragraphs.push(ensureSentencePunctuation(spoken));
    } else if (blk.kind === 'prompt') {
      const cleanPrompt = stripVoPrefixes(blk.primary).replace(/\[([^\]]+)\]/g, '$1');
      paragraphs.push(ensureSentencePunctuation(cleanPrompt));
    } else {
      const clean = stripVoPrefixes(blk.primary);
      if (clean) paragraphs.push(ensureSentencePunctuation(clean));
    }
  }

  const cta = ensureSentencePunctuation(stripVoPrefixes(script.cta));
  const isDefaultIdCta = /cek caption|cek komentar|deskripsi ya/i.test(cta);
  const isAlreadyClosing = /check the caption|cek caption atau deskripsi ya/i.test(cta);
  if (cta && !isAlreadyClosing && !(isEn && isDefaultIdCta)) {
    paragraphs.push(cta);
  }

  paragraphs.push(closingCta);
  return paragraphs.join('\n\n');
}

function formatSrtTimestamp(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function lowerFirstChar(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/^[A-Z]{2,}/.test(trimmed)) return trimmed;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

/**
 * Parses "100ml -> 250ml" or "Rp 99rb -> Rp 49 ribu" into old/new value parts.
 */
export function parseProductValueCompare(valueCompare: string): { oldVal: string; newVal: string } | null {
  const trimmed = (valueCompare || '').trim();
  if (!trimmed) return null;
  const parts = trimmed.split(/\s*(?:->|→|=>|\|)\s*/).filter(Boolean);
  if (parts.length >= 2) {
    return { oldVal: parts[0].trim(), newVal: parts[1].trim() };
  }
  return { oldVal: '', newVal: trimmed };
}

/**
 * Extracts 2-3 clean highlight/bonus lines for Product/Affiliate mode.
 */
export function parseProductHighlights(highlights: string): string[] {
  return (highlights || '')
    .split(/\r?\n|\|/)
    .map((l) => cleanMarkdownLine(l))
    .filter(Boolean)
    .slice(0, 4);
}

/**
 * Builds the exact TimelinePlan for Product / Affiliate Mode:
 * - Cinemagraph Photo-Overlay: locked to 15.0s (0-1.3 intro, 1.3-2.6 decode, 2.6-6.0 showcase, 6.0-12.5 spec upgrade, 12.5-15.0 brand curtain)
 * - Multi-Slide Showcase: flexible duration with Ken Burns slides + Gold-Edge Wipe transitions + CTA outro
 */
export function buildProductTimelinePlan(
  config: ProductAffiliateConfig,
  preset: DurationPresetId = 'auto'
): TimelinePlan {
  const fps = VIDEO_SPEC.fps;

  if (config.style === 'cinemagraph') {
    const totalDurationSec = 15.0;
    const segments: TimelineSegment[] = [
      {
        id: 'prod-intro',
        kind: 'product_intro',
        startSec: 0.0,
        endSec: 1.3,
        label: 'Cinemagraph Opening',
        motionLabel: 'Micro-Zoom 1.00→1.04',
      },
      {
        id: 'prod-decode',
        kind: 'product_decode',
        startSec: 1.3,
        endSec: 2.6,
        label: 'Kinetic Title Decode',
        motionLabel: 'Kinetic Text Decode / Scramble',
      },
      {
        id: 'prod-showcase',
        kind: 'product_showcase',
        startSec: 2.6,
        endSec: 6.0,
        label: 'Fokus Objek Produk',
        motionLabel: 'Photo Focus + Vignette Scrim',
      },
      {
        id: 'prod-upgrade',
        kind: 'product_upgrade',
        startSec: 6.0,
        endSec: 12.5,
        label: 'Spec / Value Upgrade',
        motionLabel: 'Nilai Lama Dicoret → Nilai Baru + 2 Bonus',
      },
      {
        id: 'prod-outro',
        kind: 'product_outro',
        startSec: 12.5,
        endSec: 15.0,
        label: 'Brand Curtain & CTA',
        motionLabel: 'Full-Bleed Brand Curtain + Kapsul CTA',
      },
    ];

    return {
      totalDurationSec,
      totalFrames: Math.round(totalDurationSec * fps),
      fps,
      segments,
      hasChapters: false,
      silenceDrops: [],
    };
  }

  // Multi-Slide Showcase
  const slideCount = Math.max(2, Math.min(4, config.photos.length || 3));
  const presetSec = DURATION_PRESETS.find((p) => p.id === preset)?.seconds ?? null;
  const hookDur = 2.4;
  const wipeDur = 0.3;
  const outroDur = 1.55;
  const autoTotal = hookDur + wipeDur + slideCount * 3.2 + outroDur;
  const targetTotalSec = presetSec ?? Math.max(12, Math.round(autoTotal * 10) / 10);
  const bodyBudget = Math.max(4, targetTotalSec - hookDur - wipeDur - outroDur);
  const eachSlide = bodyBudget / slideCount;

  const segments: TimelineSegment[] = [];
  let cursor = 0;

  segments.push({
    id: 'prod-hook',
    kind: 'product_hook',
    startSec: cursor,
    endSec: cursor + hookDur,
    label: 'Hero Produk',
    motionLabel: 'Brand Header + Foto Produk',
  });
  cursor += hookDur;

  segments.push({
    id: 'prod-wipe',
    kind: 'wipe_in',
    startSec: cursor,
    endSec: cursor + wipeDur,
    label: 'Gold-Edge Wipe',
    motionLabel: 'Gold-Edge Curtain Wipe',
  });
  cursor += wipeDur;

  for (let i = 0; i < slideCount; i++) {
    segments.push({
      id: `prod-slide-${i + 1}`,
      kind: 'product_slide',
      startSec: cursor,
      endSec: cursor + eachSlide,
      label: `Slide Produk 0${i + 1}`,
      photoIndex: i,
      motionLabel: `Ken Burns 1.00→1.06 · Slide 0${i + 1}`,
    });
    cursor += eachSlide;
  }

  segments.push({
    id: 'prod-outro',
    kind: 'product_outro',
    startSec: cursor,
    endSec: targetTotalSec,
    label: 'CTA Order',
    motionLabel: 'Brand Curtain + Tombol Order',
  });

  return {
    totalDurationSec: targetTotalSec,
    totalFrames: Math.round(targetTotalSec * fps),
    fps,
    segments,
    hasChapters: false,
    silenceDrops: [],
  };
}

export function generateProductCleanVoText(
  config: ProductAffiliateConfig,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const closingCta = isEn
    ? 'Check the caption or description below!'
    : 'Cek caption atau deskripsi ya!';
  const parts: string[] = [];

  if (config.productName.trim()) {
    parts.push(ensureSentencePunctuation(config.productName));
  }
  const cmp = parseProductValueCompare(config.valueCompare);
  if (cmp && cmp.oldVal && cmp.newVal) {
    parts.push(
      ensureSentencePunctuation(
        isEn
          ? `Now upgraded from ${cmp.oldVal} to ${cmp.newVal}`
          : `Kini hadir peningkatan dari ${cmp.oldVal} menjadi ${cmp.newVal}`
      )
    );
  } else if (cmp?.newVal) {
    parts.push(ensureSentencePunctuation(cmp.newVal));
  }
  if (config.pricePromo.trim()) {
    parts.push(
      ensureSentencePunctuation(
        isEn
          ? `Available now with ${config.pricePromo}`
          : `Tersedia dengan promo ${config.pricePromo}`
      )
    );
  }
  const highlights = parseProductHighlights(config.highlights);
  highlights.forEach((h) => parts.push(ensureSentencePunctuation(h)));

  const ctaLink = config.ctaLink.trim();
  const isDefaultIdCta = /keranjang kuning|cek bio|cek caption|deskripsi ya/i.test(ctaLink);
  if (ctaLink && !/cek caption atau deskripsi ya|check the caption/i.test(ctaLink)) {
    if (isEn) {
      parts.push(
        ensureSentencePunctuation(
          isDefaultIdCta
            ? 'Tap the link in bio or description to order now'
            : `Order directly via ${ctaLink}`
        )
      );
    } else {
      parts.push(ensureSentencePunctuation(`Langsung pesan sekarang melalui ${ctaLink}`));
    }
  }
  parts.push(closingCta);
  return parts.join('\n\n');
}

export function generateProductSyncedSrt(config: ProductAffiliateConfig, plan: TimelinePlan): string {
  const highlights = parseProductHighlights(config.highlights);
  const cmp = parseProductValueCompare(config.valueCompare);
  const cues: Array<{ start: number; end: number; text: string }> = [];

  for (const seg of plan.segments) {
    if (seg.kind === 'wipe_in' || seg.kind === 'product_intro') continue;
    if (seg.kind === 'product_decode' || seg.kind === 'product_hook') {
      if (config.productName.trim()) {
        cues.push({ start: seg.startSec, end: seg.endSec, text: config.productName.trim() });
      }
    } else if (seg.kind === 'product_showcase') {
      const line = highlights[0] || config.pricePromo.trim() || config.productName.trim();
      if (line) cues.push({ start: seg.startSec, end: seg.endSec, text: line });
    } else if (seg.kind === 'product_upgrade') {
      const mid = seg.startSec + (seg.endSec - seg.startSec) * 0.5;
      const specLine =
        cmp && cmp.oldVal && cmp.newVal
          ? `Dari ${cmp.oldVal} jadi ${cmp.newVal} — ${config.pricePromo.trim()}`
          : config.pricePromo.trim();
      const bonusLine = highlights.slice(0, 2).join(' · ');
      if (specLine) cues.push({ start: seg.startSec, end: mid, text: specLine });
      if (bonusLine) cues.push({ start: mid, end: seg.endSec, text: bonusLine });
    } else if (seg.kind === 'product_slide') {
      const idx = seg.photoIndex ?? 0;
      const line = highlights[idx] || config.pricePromo.trim() || config.productName.trim();
      if (line) cues.push({ start: seg.startSec, end: seg.endSec, text: line });
    } else if (seg.kind === 'product_outro') {
      const cta = config.ctaLink.trim() || 'Cek Keranjang Kuning';
      cues.push({ start: seg.startSec, end: seg.endSec, text: cta });
    }
  }

  return cues
    .map((c, i) => `${i + 1}\n${formatSrtTimestamp(c.start)} --> ${formatSrtTimestamp(c.end)}\n${c.text}`)
    .join('\n\n')
    .concat('\n');
}

/**
 * Generates an auto-synced SubRip (.srt) subtitle file matching every segment of the TimelinePlan.
 * - VS: (A | B) -> natural sentence "Bukan A, tapi B" (no "->" arrow)
 * - ANGKA: (X | Y) -> "X — Y" (clean em-dash without stiff raw pipe/hyphen)
 * - PROMPT: preserves [VARIABEL] square brackets intact
 */
export function generateSyncedSrt(script: StudioScript, plan: TimelinePlan): string {
  const cues: Array<{ start: number; end: number; text: string }> = [];

  for (const seg of plan.segments) {
    if (seg.kind === 'wipe_in') continue;

    if (seg.kind === 'hook') {
      const hookText = stripVoPrefixes(script.hook);
      const konsepText = stripVoPrefixes(script.konsep);
      const mid = seg.startSec + (seg.endSec - seg.startSec) * 0.58;
      if (hookText) cues.push({ start: seg.startSec, end: Math.max(seg.startSec + 0.5, mid), text: hookText });
      if (konsepText) cues.push({ start: mid, end: seg.endSec, text: konsepText });
    } else if (seg.kind === 'chapter') {
      const ch = seg.chapterTitle || seg.label;
      cues.push({ start: seg.startSec, end: seg.endSec, text: ch });
    } else if (seg.kind === 'block' && seg.block) {
      const blk = seg.block;
      let line = stripVoPrefixes(blk.primary);
      let cueStart = seg.startSec;

      if (blk.kind === 'hening' || seg.hasAutoSilenceDrop) {
        cueStart = Math.min(seg.endSec - 0.2, seg.startSec + VIDEO_SPEC.heningDropSec);
      }

      if (blk.kind === 'vs') {
        const right = stripVoPrefixes(blk.secondary || '');
        line = right
          ? `Bukan ${lowerFirstChar(line)}, tapi ${lowerFirstChar(right)}`
          : line;
      } else if (blk.kind === 'angka') {
        const desc = stripVoPrefixes(blk.secondary || '').replace(/^[—–\-:\s]+/, '');
        line = desc ? `${line} — ${desc}` : line;
      } else if (blk.kind === 'prompt') {
        // Explicitly preserve [VARIABEL] brackets on PROMPT: blocks
        line = stripVoPrefixes(blk.primary);
      }

      if (line) {
        cues.push({ start: cueStart, end: seg.endSec, text: line });
      }
    } else if (seg.kind === 'outro') {
      const cta = stripVoPrefixes(script.cta);
      if (cta) cues.push({ start: seg.startSec, end: seg.endSec, text: cta });
    }
  }

  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTimestamp(c.start)} --> ${formatSrtTimestamp(c.end)}\n${c.text}`
    )
    .join('\n\n')
    .concat('\n');
}

export const DEFAULT_V2_SCRIPT_TEXT = `#TAG: STUDI KASUS · LBP
Kenapa hasil AI sering terasa generik padahal prompt kamu sudah panjang?
Bukan panjang kalimatnya yang menentukan kualitas, tapi struktur kendali di tiga baris pertama.
ANGKA: 96% | LEBIH RELEVAN
VS: Tulis artikel lengkap tentang produktivitas sekarang juga | Susun 3 kerangka argumen tajam untuk pekerja kreatif beserta batas 150 kata
PROMPT: Bertindaklah sebagai [editor senior], ubah catatan [topik] menjadi [3 poin aksi] tanpa basa-basi.
HENING: Satu batasan yang tajam mengalahkan sepuluh kalimat pujian.
Ambil templat 4 blok siap pakai ini di kolom caption sekarang.`;

export const SAMPLE_WEEKLY_TXT_V2 = `#TAG: STUDI KASUS · LBP
Kenapa hasil AI sering terasa generik padahal prompt kamu sudah panjang?
Bukan panjang kalimatnya yang menentukan kualitas, tapi struktur kendali di tiga baris pertama.
ANGKA: 96% | LEBIH RELEVAN
VS: Tulis artikel lengkap tentang produktivitas sekarang juga | Susun 3 kerangka argumen tajam untuk pekerja kreatif beserta batas 150 kata
PROMPT: Bertindaklah sebagai [editor senior], ubah catatan [topik] menjadi [3 poin aksi] tanpa basa-basi.
HENING: Satu batasan yang tajam mengalahkan sepuluh kalimat pujian.
Ambil templat 4 blok siap pakai ini di kolom caption sekarang.
---
#TAG: KECEPATAN RISET
Cara memangkas riset materi 90 menit menjadi kerangka siap pakai dalam 20 menit.
Pisahkan tahap pengumpulan sudut pandang dari tahap penulisan naskah akhir.
ANGKA: 3.4X | LEBIH CEPAT
Kumpulkan 3 pertanyaan paling sering muncul dari audiens kerjamu hari ini.
PROMPT: Petakan [3 pertanyaan inti] ke dalam tabel berisi [masalah], [akar sebab], dan [langkah 5 menit].
VS: Jelaskan semua hal tentang topik ini secara umum | Fokus hanya pada 3 kesalahan paling mahal di lapangan
HENING: Kecepatan bukan soal mengetik cepat, tapi memangkas revisi berulang.
Simpan panduan alur riset ini dan cek format tabelnya di caption.
---
TAG: AUDIT PROMPT
Sebelum mengulang prompt dari nol, periksa 3 titik bocor instruksi ini.
Satu koreksi kecil pada konteks sering langsung memperbaiki 80% kualitas jawaban.
Cek apakah peran pembaca akhir sudah tertulis secara eksplisit di baris awal.
VS: Buat caption menarik untuk jualan produk kopi | Tulis 3 kalimat pembuka untuk pekerja kantoran yang butuh fokus pagi
PROMPT: Evaluasi draf [teks saya], tandai bagian yang kabur, lalu tulis ulang versi [padat 40 kata].
ANGKA: 84% | REVISI BERKURANG
HENING: Prompt yang baik terasa seperti brief kerja ke rekan paling senior.
Ketik "AUDIT" di komentar atau baca daftar periksa lengkap di caption.
---
TAG: STRUKTUR BELAJAR
Berhenti menyuruh AI merangkum buku panjang dalam satu paragraf dangkal.
Gunakan metode bedah bertahap agar setiap konsep benar-benar menempel di ingatan.
Minta AI mengekstrak 3 prinsip utama yang paling bertentangan dengan kebiasaan umum.
PROMPT: Dari materi [bab buku], buat [1 studi kasus nyata] dan [2 pertanyaan refleksi] untuk saya jawab.
VS: Rangkum bab ini dalam 5 poin singkat | Uji pemahaman saya lewat 2 skenario keputusan kerja nyata
ANGKA: 91% | DAYA INGAT NAIK
HENING: Membaca ringkasan membuatmu merasa paham; menjawab skenario membuatmu benar-benar menguasai.
Salin prompt belajar aktif ini langsung dari kolom caption.
---
TAG: SISTEM KONTEN
Cara mengubah satu catatan rapat biasa menjadi 5 ide konten edukasi terstruktur.
Kamu tidak kehabisan ide; kamu hanya belum punya pola ekstraksi dari pengalaman harian.
Ambil satu kendala nyata yang baru saja selesai kamu bereskan minggu ini.
PROMPT: Ubah studi kasus [kendala tim] menjadi [5 sudut pandang]: mitos, perbandingan, angka, prompt, dan ringkasan.
VS: Beri saya 10 ide konten acak yang sedang ramai | Galilah 5 pelajaran spesifik dari kasus nyata yang saya alami sendiri
HENING: Pengalaman lapangan yang dirapikan selalu menang dari teori hasil salin-tempel.
Cek contoh lengkap konversi catatan harian ke skrip di kolom caption.`;
