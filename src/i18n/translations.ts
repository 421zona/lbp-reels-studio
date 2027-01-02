export type StudioLang = 'id' | 'en';

const LANG_STORAGE_KEY = 'lbp_studio_lang';

export function getInitialLang(): StudioLang {
  if (typeof window === 'undefined') return 'id';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'id';
}

export function persistLang(lang: StudioLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

export interface StudioStrings {
  brandTitle: string;
  brandSubtitle: string;
  // Left monitor controls
  play: string;
  pause: string;
  downloadMp4: string;
  downloadWebm: string;
  downloadCover45: string;
  downloadThumb169: string;
  downloadZipPack: string;
  safeZone: string;
  foleyOn: string;
  foleyMuted: string;
  cancelRender: string;
  // Right daily mode
  uploadTitle: string;
  uploadHint: string;
  chooseFile: string;
  quickPasteTitle: string;
  quickPastePlaceholder: string;
  applyQuickPaste: string;
  activeScriptTitle: string;
  copyVoScript: string;
  copiedVoScript: string;
  downloadSampleTxt: string;
  weeklyBatchBtn: string;
  advancedBtn: string;
  blocksLabel: string;
  qcPassedShort: string;
  qcWarnShort: string;
  // Advanced drawer (3 tabs)
  advancedTitle: string;
  tabAudioDuration: string;
  tabEditScenes: string;
  tabDesignQc: string;
  close: string;
  durationLabel: string;
  ratioLabel: string;
  foleySectionTitle: string;
  foleySectionDesc: string;
  downloadFullWav: string;
  testSound: string;
  tagPillLabel: string;
  hookLabel: string;
  konsepLabel: string;
  ctaLabel: string;
  addBlockBtn: string;
  removeBlock: string;
  jumpToScene: string;
  archetypeSectionTitle: string;
  archetypeSectionDesc: string;
  syncMapTitle: string;
  syncMapDesc: string;
  componentLibTitle: string;
  qcReportTitle: string;
  qcHookClean: string;
  qcHookDetected: string;
  qcAutoReplace: string;
  shariaChecklistTitle: string;
  shariaItemCreatures: string;
  shariaItemSilence: string;
  shariaItemSandwich: string;
  shariaItemSafeZone: string;
  // Batch drawer
  batchTitle: string;
  batchDesc: string;
  batchLoadSample: string;
  batchClear: string;
  batchVideosDetected: string;
  batchRenderAllZip: string;
  batchRenderingZip: string;
  batchQueueTitle: string;
  batchPreviewBtn: string;
  batchPreviewingBtn: string;
  batchEmpty: string;
  // Safari PNG modal
  coverModalTitle916: string;
  coverModalTitle169: string;
  coverModalIosHint: string;
  coverModalDownloadBtn: string;
  // PWA
  installApp: string;
  installIosTitle: string;
  installIosStep1: string;
  installIosStep2: string;
  offlineBanner: string;
  // Mode Switch & Product / Affiliate
  modeEducation: string;
  modeProduct: string;
  productStyleMulti: string;
  productStyleCinemagraph: string;
  productUploadTitle: string;
  productUploadHint: string;
  productShariaNote: string;
  productNameLabel: string;
  productValueCompareLabel: string;
  productValueComparePlaceholder: string;
  productPriceLabel: string;
  productHighlightsLabel: string;
  productHighlightsPlaceholder: string;
  productCtaLabel: string;
  productCtaPlaceholder: string;
  // Brand Kit
  brandKitTitle: string;
  brandKitDesc: string;
  brandCustomPrimary: string;
  brandCustomAccent: string;
  brandCustomWatermark: string;
  // Notices
  appliedNotice: string;
  voCopiedNotice: string;
  mp4SuccessNotice: string;
  mp4SafariFallbackNotice: string;
  mp4UnsupportedNotice: string;
  webmSuccessNotice: string;
  webmUnavailableNotice: string;
  zipSuccessNotice: string;
  coverSuccessNotice: string;
}

export const TRANSLATIONS: Record<StudioLang, StudioStrings> = {
  id: {
    brandTitle: 'LBP Reels Studio',
    brandSubtitle: '@learningbyprompting · 100% Client-Side',
    play: 'Putar',
    pause: 'Jeda',
    downloadMp4: 'Unduh MP4',
    downloadWebm: 'Unduh WebM (cadangan)',
    downloadCover45: 'Unduh Cover 4:5',
    downloadThumb169: 'Thumbnail 16:9',
    downloadZipPack: 'Paket .ZIP',
    safeZone: 'Safe Zone',
    foleyOn: 'Foley Aktif',
    foleyMuted: 'Foley Bisu',
    cancelRender: 'Batalkan',
    uploadTitle: 'Upload File Naskah (.txt / .md / .json / .csv)',
    uploadHint: 'Satuan otomatis masuk editor · File mingguan (---) otomatis masuk Batching 1 Pekan.',
    chooseFile: 'Pilih File',
    quickPasteTitle: 'Tempel Cepat (Quick Paste)',
    quickPastePlaceholder:
      'TAG: POLA PROMPTING\nBaris 1: Hook pembuka...\nBaris 2: Konsep utama...\nANGKA: 96% | LEBIH RELEVAN\nVS: Cara lama | Pola LBP\nPROMPT: Tulis [topik] untuk [audiens]\nHENING: Kalimat klimaks...\nBaris terakhir: CTA penutup...',
    applyQuickPaste: 'Terapkan',
    activeScriptTitle: 'Naskah Aktif',
    copyVoScript: 'Salin Naskah VO',
    copiedVoScript: 'Tersalin!',
    downloadSampleTxt: 'Unduh Contoh .TXT',
    weeklyBatchBtn: 'Batching 1 Pekan',
    advancedBtn: 'Atur Lanjutan',
    blocksLabel: 'blok',
    qcPassedShort: 'QC Lolos',
    qcWarnShort: 'Jargon di Hook',
    advancedTitle: 'Atur Lanjutan',
    tabAudioDuration: 'Suara & Durasi',
    tabEditScenes: 'Edit Adegan',
    tabDesignQc: 'Desain & QC',
    close: 'Tutup',
    durationLabel: 'Preset Durasi Video',
    ratioLabel: 'Rasio Kanvas',
    foleySectionTitle: 'True-Silence Foley (44.1kHz Mono)',
    foleySectionDesc:
      'Nol musik, nol nada, background bed digital silence (0.0) dengan jeda HENING: 0.35 detik.',
    downloadFullWav: 'Unduh Trek .WAV',
    testSound: 'Uji',
    tagPillLabel: 'Tag Pill',
    hookLabel: 'Baris 1 · Hook Pembuka (Navy #0a0f1e)',
    konsepLabel: 'Baris 2 · Konsep Utama',
    ctaLabel: 'Baris Terakhir · CTA Outro',
    addBlockBtn: '+ Tambah Adegan',
    removeBlock: 'Hapus',
    jumpToScene: 'Lihat',
    archetypeSectionTitle: 'Mode Gerak · Auto-Sync Cerdas & Archetype A/B/C/D',
    archetypeSectionDesc:
      'Auto-Sync membaca tiap adegan untuk memasangkan 16 komponen motion LBP + Foley yang paling sinkron secara otomatis.',
    syncMapTitle: 'Peta Sinkronisasi Adegan Aktif (Konten → Gerak + Audio)',
    syncMapDesc: 'Klik adegan untuk melompat langsung ke pratinjau kanvas.',
    componentLibTitle: 'Library 16 Komponen Motion LBP (Zero Living Creatures)',
    qcReportTitle: 'Laporan QC Syariat & Bahasa Hook',
    qcHookClean: 'Lolos QC Hook · Bebas jargon teknis (LLM, Orchestrator, Multi-Agent, Benchmark).',
    qcHookDetected: 'Istilah teknis terdeteksi di Hook:',
    qcAutoReplace: 'Ganti Otomatis',
    shariaChecklistTitle: 'Audit Kepatuhan Visual & Audio',
    shariaItemCreatures: 'Zero Living Creatures — 100% tipografi, kartu, metrik & garis aksen',
    shariaItemSilence: 'True-Silence Foley — background bed digital zero 0.0, tanpa musik/nada',
    shariaItemSandwich: 'Brand Sandwich Arc — Navy #0a0f1e → Gold Wipe → Paper #f4f1ea → Dark Outro',
    shariaItemSafeZone: 'Safe Zone aktif — ruang subtitle VO bersih & watermark aman',
    batchTitle: 'Batching 1 Pekan',
    batchDesc: 'Tempel banyak naskah dipisah baris --- lalu unduh 1 bundel .ZIP lengkap (MP4 + Cover + .srt + VO .txt).',
    batchLoadSample: 'Muat 5 Contoh',
    batchClear: 'Kosongkan',
    batchVideosDetected: 'video terdeteksi',
    batchRenderAllZip: 'Render Semua & Unduh Paket .ZIP',
    batchRenderingZip: 'Merender Paket Batch .ZIP…',
    batchQueueTitle: 'Antrean Render',
    batchPreviewBtn: 'Pratinjau',
    batchPreviewingBtn: 'Aktif',
    batchEmpty: 'Belum ada naskah di antrean batch. Muat contoh atau unggah file mingguan (---).',
    coverModalTitle916: 'Cover IG 4:5 (1080×1350 PNG)',
    coverModalTitle169: 'Thumbnail 16:9 (1920×1080 PNG)',
    coverModalIosHint: 'Di Safari iPhone/iPad: tekan lama gambar di bawah lalu pilih "Simpan ke Foto".',
    coverModalDownloadBtn: 'Unduh File PNG',
    installApp: 'Pasang Aplikasi',
    installIosTitle: 'Pasang di iPhone / iPad',
    installIosStep1: '1. Ketuk tombol Bagikan (Share) di bilah Safari.',
    installIosStep2: '2. Pilih "Tambahkan ke Layar Utama" (Add to Home Screen).',
    offlineBanner: 'Mode Offline Aktif — Studio tetap berjalan 100% lokal di perangkat.',
    modeEducation: 'Edukasi / Teks',
    modeProduct: 'Produk / Affiliate',
    productStyleMulti: 'Multi-Slide Showcase',
    productStyleCinemagraph: 'Cinemagraph 15 Detik',
    productUploadTitle: 'Upload 1–4 Foto Produk (JPG / PNG / WebP)',
    productUploadHint: 'Diproses 100% lokal di browser tanpa unggah ke server.',
    productShariaNote:
      'Pengingat Syariat: Unggah foto objek produk yang bersih tanpa wajah, aurat, atau makhluk bernyawa.',
    productNameLabel: 'Nama Produk',
    productValueCompareLabel: 'Nilai Lama → Baru (Opsional)',
    productValueComparePlaceholder: '100ml -> 250ml atau Rp 99rb -> Rp 49rb',
    productPriceLabel: 'Harga / Promo',
    productHighlightsLabel: '2–3 Keunggulan / Bonus Utama (1 baris per poin)',
    productHighlightsPlaceholder: 'Gratis Ongkir Seluruh Indonesia\nBonus 2 Sachet Tester',
    productCtaLabel: 'Tombol / Link CTA',
    productCtaPlaceholder: 'Cek Keranjang Kuning / lynk.id/akunanda',
    brandKitTitle: 'Multi-Preset Brand Kit',
    brandKitDesc:
      'Ganti palet warna & watermark untuk seluruh video dan Cover 4:5 (tersimpan otomatis di browser).',
    brandCustomPrimary: 'Warna Latar Utama',
    brandCustomAccent: 'Warna Aksen',
    brandCustomWatermark: 'Watermark (@akun_anda)',
    appliedNotice: 'Naskah berhasil diterapkan ke kanvas pratinjau.',
    voCopiedNotice: 'Naskah VO bersih (tanpa tag waktu) berhasil disalin ke clipboard.',
    mp4SuccessNotice: 'Video MP4 berhasil dirender dan diunduh.',
    mp4SafariFallbackNotice: 'Video dirender via mode kompatibilitas Safari/MediaRecorder dengan audio Foley.',
    mp4UnsupportedNotice:
      'Peramban ini tidak punya encoder H.264/AAC, jadi Unduhan MP4 tidak tersedia. Pakai tombol Unduh WebM (cadangan) — berkas .webm bisa diputar di Chrome, Edge, dan Firefox.',
    webmSuccessNotice: 'Video WebM (cadangan) dirender dan diunduh.',
    webmUnavailableNotice:
      'Peramban ini tidak bisa mengekspor video: tanpa encoder H.264/AAC dan tanpa perekam WebM. Coba Chrome atau Edge terbaru.',
    zipSuccessNotice: 'Paket .ZIP lengkap (Video + Cover + Subtitle .srt + Naskah VO .txt) berhasil diunduh.',
    coverSuccessNotice: 'Gambar PNG siap disimpan.',
  },
  en: {
    brandTitle: 'LBP Reels Studio',
    brandSubtitle: '@learningbyprompting · 100% Client-Side',
    play: 'Play',
    pause: 'Pause',
    downloadMp4: 'Download MP4',
    downloadWebm: 'Download WebM (fallback)',
    downloadCover45: 'Cover 4:5',
    downloadThumb169: 'Thumbnail 16:9',
    downloadZipPack: '.ZIP Bundle',
    safeZone: 'Safe Zone',
    foleyOn: 'Foley On',
    foleyMuted: 'Foley Muted',
    cancelRender: 'Cancel',
    uploadTitle: 'Upload Script File (.txt / .md / .json / .csv)',
    uploadHint: 'Single files load into editor · Weekly files (---) route to Weekly Batch.',
    chooseFile: 'Choose File',
    quickPasteTitle: 'Quick Paste',
    quickPastePlaceholder:
      'TAG: PROMPT PATTERNS\nLine 1: Opening hook...\nLine 2: Core concept...\nANGKA: 96% | MORE RELEVANT\nVS: Old habit | LBP pattern\nPROMPT: Act as [role] for [audience]\nHENING: Climax takeaway...\nLast line: Closing CTA...',
    applyQuickPaste: 'Apply',
    activeScriptTitle: 'Active Script',
    copyVoScript: 'Copy VO Script',
    copiedVoScript: 'Copied!',
    downloadSampleTxt: 'Sample .TXT',
    weeklyBatchBtn: 'Weekly Batch',
    advancedBtn: 'Advanced',
    blocksLabel: 'blocks',
    qcPassedShort: 'QC Passed',
    qcWarnShort: 'Hook Jargon',
    advancedTitle: 'Advanced Settings',
    tabAudioDuration: 'Audio & Duration',
    tabEditScenes: 'Edit Scenes',
    tabDesignQc: 'Design & QC',
    close: 'Close',
    durationLabel: 'Video Duration Preset',
    ratioLabel: 'Canvas Aspect Ratio',
    foleySectionTitle: 'True-Silence Foley (44.1kHz Mono)',
    foleySectionDesc:
      'Zero music, zero tones, strict digital zero (0.0) bed with 0.35s HENING: silence drops.',
    downloadFullWav: 'Download .WAV Track',
    testSound: 'Test',
    tagPillLabel: 'Tag Pill',
    hookLabel: 'Line 1 · Opening Hook (Navy #0a0f1e)',
    konsepLabel: 'Line 2 · Core Concept',
    ctaLabel: 'Last Line · Closing CTA',
    addBlockBtn: '+ Add Scene Block',
    removeBlock: 'Remove',
    jumpToScene: 'View',
    archetypeSectionTitle: 'Motion Mode · Smart Auto-Sync & Archetype A/B/C/D',
    archetypeSectionDesc:
      'Smart Auto-Sync reads each scene line to automatically match the 16 LBP motion components with synced Foley audio.',
    syncMapTitle: 'Active Scene Sync Map (Content → Motion + Foley)',
    syncMapDesc: 'Click any scene to jump straight to it on the live preview canvas.',
    componentLibTitle: '16 LBP Motion Component Library (Zero Living Creatures)',
    qcReportTitle: 'Sharia & Hook Language QC Report',
    qcHookClean: 'Hook QC Passed · Free of technical jargon (LLM, Orchestrator, Multi-Agent, Benchmark).',
    qcHookDetected: 'Technical jargon detected in Hook:',
    qcAutoReplace: 'Auto-Replace',
    shariaChecklistTitle: 'Visual & Audio Compliance Audit',
    shariaItemCreatures: 'Zero Living Creatures — 100% typography, cards, metrics & accent lines',
    shariaItemSilence: 'True-Silence Foley — strict 0.0 digital zero bed, zero music or tones',
    shariaItemSandwich: 'Brand Sandwich Arc — Navy #0a0f1e → Gold Wipe → Paper #f4f1ea → Dark Outro',
    shariaItemSafeZone: 'Safe Zone active — clean VO subtitle clearance & safe watermark',
    batchTitle: 'Weekly Batch Production',
    batchDesc: 'Paste multiple scripts separated by --- to export 1 complete .ZIP bundle (MP4 + Cover + .srt + pure VO .txt).',
    batchLoadSample: 'Load 5 Samples',
    batchClear: 'Clear',
    batchVideosDetected: 'videos detected',
    batchRenderAllZip: 'Render All & Download .ZIP Pack',
    batchRenderingZip: 'Rendering Batch .ZIP Pack…',
    batchQueueTitle: 'Render Queue',
    batchPreviewBtn: 'Preview',
    batchPreviewingBtn: 'Active',
    batchEmpty: 'No scripts in batch queue yet. Load sample scripts or upload a weekly file (---).',
    coverModalTitle916: 'IG Cover 4:5 (1080×1350 PNG)',
    coverModalTitle169: 'YouTube Thumbnail 16:9 (1920×1080 PNG)',
    coverModalIosHint: 'On iPhone/iPad Safari: long-press the image below and tap "Save to Photos".',
    coverModalDownloadBtn: 'Download PNG File',
    installApp: 'Install App',
    installIosTitle: 'Install on iPhone / iPad',
    installIosStep1: '1. Tap the Share button in Safari toolbar.',
    installIosStep2: '2. Scroll down and tap "Add to Home Screen".',
    offlineBanner: 'Offline Mode — Studio continues running 100% locally on your device.',
    modeEducation: 'Education / Text',
    modeProduct: 'Product / Affiliate',
    productStyleMulti: 'Multi-Slide Showcase',
    productStyleCinemagraph: 'Cinemagraph 15s',
    productUploadTitle: 'Upload 1–4 Product Photos (JPG / PNG / WebP)',
    productUploadHint: 'Processed 100% locally in your browser — never uploaded to any server.',
    productShariaNote:
      'Sharia Reminder: Upload clean product object photos only — no faces, awrah, or living creatures.',
    productNameLabel: 'Product Name',
    productValueCompareLabel: 'Old → New Value (Optional)',
    productValueComparePlaceholder: '100ml -> 250ml or $29 -> $14',
    productPriceLabel: 'Price / Promo',
    productHighlightsLabel: '2–3 Key Highlights / Bonuses (1 per line)',
    productHighlightsPlaceholder: 'Free Nationwide Shipping\nBonus 2 Sample Packs',
    productCtaLabel: 'CTA Button / Link',
    productCtaPlaceholder: 'Tap Yellow Basket / lynk.id/yourhandle',
    brandKitTitle: 'Multi-Preset Brand Kit',
    brandKitDesc:
      'Switch color palette & watermark across all videos and 4:5 covers (auto-saved locally).',
    brandCustomPrimary: 'Primary Background',
    brandCustomAccent: 'Accent Color',
    brandCustomWatermark: 'Watermark (@yourhandle)',
    appliedNotice: 'Script applied to live canvas preview.',
    voCopiedNotice: 'Clean VO script (no timestamps or prefixes) copied to clipboard.',
    mp4SuccessNotice: 'MP4 video rendered and downloaded.',
    mp4SafariFallbackNotice: 'Video rendered via Safari/MediaRecorder compatibility mode with synced Foley audio.',
    mp4UnsupportedNotice:
      'This browser has no H.264/AAC encoder, so Download MP4 is unavailable. Use Download WebM (fallback) — the .webm file plays in Chrome, Edge, and Firefox.',
    webmSuccessNotice: 'WebM (fallback) video rendered and downloaded.',
    webmUnavailableNotice:
      'This browser cannot export video: no H.264/AAC encoder and no WebM recorder. Try recent Chrome or Edge.',
    zipSuccessNotice: 'Complete .ZIP bundle (Video + Cover + .srt + VO .txt) downloaded.',
    coverSuccessNotice: 'PNG image ready to save.',
  },
};
