import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  Download,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { isIOSSafariDevice, trackStudioEvent } from './analytics/privacyAnalytics';
import { AdvancedDrawer } from './components/AdvancedDrawer';
import { BatchDrawer } from './components/BatchDrawer';
import { CoverPreviewModal } from './components/CoverPreviewModal';
import { PostingPackPanel } from './components/PostingPackPanel';
import { ProductModePanel } from './components/ProductModePanel';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { ReelsPreviewStage } from './components/ReelsPreviewStage';
import {
  exportBatchToZip,
  exportCoverOrThumbnailPng,
  ExportProgress,
  ExportRenderOptions,
  exportSinglePackageZip,
  exportVideoToMp4,
  exportVideoToWebm,
  triggerBrowserDownload,
} from './export/videoExporter';
import { detectBrowserExportSupport, ExportSupport } from './export/exportSupport';
import { getInitialLang, persistLang, StudioLang, TRANSLATIONS } from './i18n/translations';
import {
  checkImageFileContent,
  checkImageFileMeta,
  checkScriptFileContent,
  checkScriptFileMeta,
  readHeadBytes,
  uploadErrorMessage,
  UploadErrorReason,
} from './utils/fileValidation';
import { INPUT_LIMITS } from './utils/inputLimits';
import {
  AspectRatioId,
  BatchScriptItem,
  BrandKitConfig,
  buildProductTimelinePlan,
  buildTimelinePlan,
  checkHookJargon,
  DEFAULT_PRODUCT_CONFIG,
  DEFAULT_V2_SCRIPT_TEXT,
  DurationPresetId,
  formatTimecode,
  generateCleanVoText,
  generateProductCleanVoText,
  loadBrandKitFromStorage,
  MotionArchetypeId,
  parseSingleScriptText,
  parseUploadedScriptFile,
  persistBrandKitToStorage,
  ProductAffiliateConfig,
  ProductPhotoAsset,
  resolveBrandTheme,
  SAMPLE_WEEKLY_TXT_V2,
  slugifyFilename,
  StudioMode,
  StudioScript,
  VIDEO_SPEC,
} from './types/studio';

interface StudioNotice {
  type: 'success' | 'error';
  message: string;
}

interface CoverModalState {
  url: string;
  blob: Blob;
  filename: string;
}

export default function App() {
  const [lang, setLang] = useState<StudioLang>(() => getInitialLang());
  const t = TRANSLATIONS[lang];

  const [studioMode, setStudioMode] = useState<StudioMode>('education');
  const [rightTab, setRightTab] = useState<'education' | 'product' | 'posting'>('education');
  const [ratio, setRatio] = useState<AspectRatioId>('9:16');
  const [durationPreset, setDurationPreset] = useState<DurationPresetId>('auto');
  const [archetype, setArchetype] = useState<MotionArchetypeId>('AUTO');
  const [brandKit, setBrandKit] = useState<BrandKitConfig>(() => loadBrandKitFromStorage());
  const [productConfig, setProductConfig] = useState<ProductAffiliateConfig>(DEFAULT_PRODUCT_CONFIG);
  const [productImages, setProductImages] = useState<Record<string, HTMLImageElement>>({});

  const [appliedSingleText, setAppliedSingleText] = useState<string>(DEFAULT_V2_SCRIPT_TEXT);
  const [draftPasteText, setDraftPasteText] = useState<string>(DEFAULT_V2_SCRIPT_TEXT);
  const [rawBatchText, setRawBatchText] = useState<string>(SAMPLE_WEEKLY_TXT_V2);
  const [batchPreviewItem, setBatchPreviewItem] = useState<BatchScriptItem | null>(null);
  const [seekRequestSec, setSeekRequestSec] = useState<number | null>(null);

  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [batchOpen, setBatchOpen] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [voCopied, setVoCopied] = useState<boolean>(false);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [notice, setNotice] = useState<StudioNotice | null>(null);
  const [exportSupport, setExportSupport] = useState<ExportSupport | null>(null);
  const [coverModal, setCoverModal] = useState<CoverModalState | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const productPhotoUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    persistLang(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    persistBrandKitToStorage(brandKit);
  }, [brandKit]);

  // M2: cek dukungan encoder H.264/AAC & perekam WebM saat halaman dibuka.
  useEffect(() => {
    let cancelled = false;
    detectBrowserExportSupport()
      .then((support) => {
        if (!cancelled) setExportSupport(support);
      })
      .catch(() => {
        if (!cancelled) setExportSupport({ mp4: true, webm: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (coverModal?.url) URL.revokeObjectURL(coverModal.url);
    };
  }, [coverModal]);

  useEffect(() => {
    return () => {
      for (const u of productPhotoUrlsRef.current) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      }
      productPhotoUrlsRef.current = [];
    };
  }, []);

  const brandTheme = useMemo(() => resolveBrandTheme(brandKit), [brandKit]);

  const parsedSingleScript = useMemo(
    () => ({ ...parseSingleScriptText(appliedSingleText), archetype }),
    [appliedSingleText, archetype]
  );

  const activeScript: StudioScript = batchPreviewItem
    ? { ...batchPreviewItem.script, archetype }
    : parsedSingleScript;

  const activePlan = useMemo(
    () =>
      studioMode === 'product'
        ? buildProductTimelinePlan(productConfig)
        : buildTimelinePlan(activeScript, durationPreset),
    [studioMode, productConfig, activeScript, durationPreset]
  );

  const hookJargon = useMemo(() => checkHookJargon(activeScript.hook), [activeScript.hook]);

  const previewLabel =
    studioMode === 'product'
      ? `${
          productConfig.style === 'cinemagraph'
            ? t.productStyleCinemagraph
            : t.productStyleMulti
        } · ${formatTimecode(activePlan.totalDurationSec)}`
      : batchPreviewItem
      ? `Batch #${String(batchPreviewItem.index).padStart(2, '0')} · ${formatTimecode(activePlan.totalDurationSec)}`
      : `${activeScript.tagPill} · ${formatTimecode(activePlan.totalDurationSec)}`;

  const handleAddProductPhotos = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = Math.max(0, 4 - productConfig.photos.length);
    if (remainingSlots === 0) return;

    const rejected: { reason: UploadErrorReason; name: string }[] = [];
    const accepted: File[] = [];
    for (const file of incoming) {
      if (accepted.length >= remainingSlots) break;
      const meta = checkImageFileMeta(file);
      if (!meta.ok) {
        rejected.push({ reason: meta.reason!, name: file.name });
        continue;
      }
      const head = await readHeadBytes(file, 16);
      const contentCheck = checkImageFileContent(file.name, head);
      if (!contentCheck.ok) {
        rejected.push({ reason: contentCheck.reason!, name: file.name });
        continue;
      }
      accepted.push(file);
    }

    if (rejected.length > 0) {
      const first = rejected[0];
      setNotice({ type: 'error', message: uploadErrorMessage(first.reason, lang, first.name) });
    }
    if (accepted.length === 0) return;

    const addedAssets: ProductPhotoAsset[] = accepted.map((file, idx) => {
      const id = `photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
      const url = URL.createObjectURL(file);
      productPhotoUrlsRef.current.push(url);

      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        setProductImages((prev) => ({ ...prev, [id]: img }));
      };
      img.src = url;

      return { id, name: file.name, url };
    });

    setProductConfig((prev) => ({
      ...prev,
      photos: [...prev.photos, ...addedAssets].slice(0, 4),
    }));
  };

  const handleRemoveProductPhoto = (photoId: string) => {
    setProductConfig((prev) => {
      const target = prev.photos.find((p) => p.id === photoId);
      if (target) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {
          // ignore
        }
        productPhotoUrlsRef.current = productPhotoUrlsRef.current.filter((u) => u !== target.url);
      }
      return {
        ...prev,
        photos: prev.photos.filter((p) => p.id !== photoId),
      };
    });
    setProductImages((prev) => {
      const next = { ...prev };
      delete next[photoId];
      return next;
    });
  };

  const activeRenderOpts: ExportRenderOptions = useMemo(
    () => ({
      mode: studioMode,
      productConfig,
      productImages,
      brandTheme,
      lang,
    }),
    [studioMode, productConfig, productImages, brandTheme, lang]
  );

  const handleApplyQuickPaste = () => {
    setAppliedSingleText(draftPasteText);
    setBatchPreviewItem(null);
    setNotice({ type: 'success', message: t.appliedNotice });
  };

  const handleSyncScriptFromDrawer = (nextRaw: string) => {
    setAppliedSingleText(nextRaw);
    setDraftPasteText(nextRaw);
    setBatchPreviewItem(null);
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    const metaCheck = checkScriptFileMeta(file);
    if (!metaCheck.ok) {
      setNotice({ type: 'error', message: uploadErrorMessage(metaCheck.reason!, lang, file.name) });
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let content: string;
      try {
        content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        setNotice({
          type: 'error',
          message: uploadErrorMessage('script-binary', lang, file.name),
        });
        return;
      }
      const contentCheck = checkScriptFileContent(file.name, bytes, content);
      if (!contentCheck.ok) {
        setNotice({
          type: 'error',
          message: uploadErrorMessage(contentCheck.reason!, lang, file.name),
        });
        return;
      }
      const result = parseUploadedScriptFile(file.name, content);
      const tooLong =
        (result.mode === 'batch' && (result.batchText || '').length > INPUT_LIMITS.batchText) ||
        (result.mode === 'single' && (result.singleText || '').length > INPUT_LIMITS.quickPaste);
      if (tooLong) {
        setNotice({
          type: 'error',
          message: uploadErrorMessage('script-too-large', lang, file.name),
        });
        return;
      }
      if (result.mode === 'batch' && result.batchText) {
        setRawBatchText(result.batchText);
        setBatchPreviewItem(null);
        setBatchOpen(true);
      } else if (result.singleText) {
        setAppliedSingleText(result.singleText);
        setDraftPasteText(result.singleText);
        setBatchPreviewItem(null);
        setStudioMode('education');
        setRightTab('education');
      }
      setNotice({ type: 'success', message: result.summary });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membaca file naskah.',
      });
    }
  };

  const handleCopyVoScript = async () => {
    const pureVo =
      studioMode === 'product'
        ? generateProductCleanVoText(productConfig, lang)
        : generateCleanVoText(activeScript, lang);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pureVo);
      } else {
        const ta = document.createElement('textarea');
        ta.value = pureVo;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setVoCopied(true);
      setTimeout(() => setVoCopied(false), 1800);
      setNotice({ type: 'success', message: t.voCopiedNotice });
      trackStudioEvent('salin-naskah-vo');
    } catch {
      setNotice({ type: 'error', message: 'Gagal menyalin ke clipboard.' });
    }
  };

  const handleDownloadSampleTxt = () => {
    const blob = new Blob([SAMPLE_WEEKLY_TXT_V2], { type: 'text/plain;charset=utf-8' });
    triggerBrowserDownload(blob, 'contoh-naskah-mingguan-lbp.txt');
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleDownloadMp4 = async () => {
    if (isExporting) return;
    if (exportSupport && !exportSupport.mp4) {
      setNotice({
        type: 'error',
        message: exportSupport.webm ? t.mp4UnsupportedNotice : t.webmUnavailableNotice,
      });
      return;
    }
    trackStudioEvent('unduh-mp4', ratio);
    setNotice(null);
    setIsExporting(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportProgress({
      phase: 'init',
      percent: 1,
      label: `Menyiapkan render ${ratio} (${activePlan.totalFrames} frame)…`,
    });

    try {
      const res = await exportVideoToMp4(
        activeScript,
        activePlan,
        ratio,
        (p) => setExportProgress(p),
        controller.signal,
        activeRenderOpts
      );
      const slug = slugifyFilename(
        studioMode === 'product' ? productConfig.productName : activeScript.hook,
        'lbp-studio'
      );
      const ratioTag = ratio === '9:16' ? '9x16' : '16x9';
      const durTag = `${Math.round(activePlan.totalDurationSec)}s`;
      const filename = `lbp-${ratioTag}-${durTag}-${slug}.${res.extension}`;
      triggerBrowserDownload(res.blob, filename);

      setNotice({
        type: 'success',
        message:
          res.engine === 'mediarecorder'
            ? `${t.mp4SafariFallbackNotice} (${filename})`
            : res.audioNote ||
              `${t.mp4SuccessNotice} · Audio AAC 48kHz Stereo (${res.audioChunks ?? 0} paket) (${filename})`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengekspor video.',
      });
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
      setTimeout(() => setExportProgress(null), 1500);
    }
  };

  const handleDownloadWebm = async () => {
    if (isExporting) return;
    if (exportSupport && !exportSupport.webm) {
      setNotice({ type: 'error', message: t.webmUnavailableNotice });
      return;
    }
    trackStudioEvent('unduh-webm', ratio);
    setNotice(null);
    setIsExporting(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportProgress({
      phase: 'init',
      percent: 1,
      label: `Menyiapkan WebM cadangan ${ratio} (${activePlan.totalFrames} frame)…`,
    });

    try {
      const res = await exportVideoToWebm(
        activeScript,
        activePlan,
        ratio,
        (p) => setExportProgress(p),
        controller.signal,
        activeRenderOpts
      );
      const slug = slugifyFilename(
        studioMode === 'product' ? productConfig.productName : activeScript.hook,
        'lbp-studio'
      );
      const ratioTag = ratio === '9:16' ? '9x16' : '16x9';
      const durTag = `${Math.round(activePlan.totalDurationSec)}s`;
      const filename = `lbp-${ratioTag}-${durTag}-${slug}.webm`;
      triggerBrowserDownload(res.blob, filename);
      setNotice({
        type: 'success',
        message: `${t.webmSuccessNotice} (${filename})`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengekspor video WebM.',
      });
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
      setTimeout(() => setExportProgress(null), 1500);
    }
  };

  const handleDownloadCover = async () => {
    if (isExporting) return;
    setNotice(null);
    try {
      const pngBlob = await exportCoverOrThumbnailPng(
        activeScript,
        activePlan,
        ratio,
        activeRenderOpts
      );
      const slug = slugifyFilename(
        studioMode === 'product' ? productConfig.productName : activeScript.hook,
        'lbp-studio'
      );
      const filename =
        ratio === '9:16' ? `lbp-cover-4x5-${slug}.png` : `lbp-thumbnail-16x9-${slug}.png`;

      if (isIOSSafariDevice()) {
        if (coverModal?.url) URL.revokeObjectURL(coverModal.url);
        const url = URL.createObjectURL(pngBlob);
        setCoverModal({ url, blob: pngBlob, filename });
      } else {
        triggerBrowserDownload(pngBlob, filename);
        setNotice({ type: 'success', message: `${t.coverSuccessNotice} (${filename})` });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membuat gambar PNG.',
      });
    }
  };

  const handleDownloadSingleZip = async () => {
    if (isExporting) return;
    trackStudioEvent('unduh-zip', ratio);
    setNotice(null);
    setIsExporting(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportProgress({
      phase: 'init',
      percent: 1,
      label: 'Menyiapkan paket lengkap .ZIP (MP4 + Cover + .SRT + VO)…',
    });

    try {
      const { blob, filename } = await exportSinglePackageZip(
        activeScript,
        activePlan,
        ratio,
        (p) => setExportProgress(p),
        controller.signal,
        activeRenderOpts
      );
      triggerBrowserDownload(blob, filename);
      setNotice({ type: 'success', message: `${t.zipSuccessNotice} (${filename})` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membuat paket .ZIP.',
      });
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
      setTimeout(() => setExportProgress(null), 1500);
    }
  };

  const handleRenderBatchZip = async (items: BatchScriptItem[]) => {
    if (isExporting || items.length === 0) return;
    trackStudioEvent('batching-1-pekan', `${items.length}v-${ratio}`);
    setNotice(null);
    setIsExporting(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportProgress({
      phase: 'init',
      percent: 1,
      label: `Memulai Batching 1 Pekan (${items.length} video · MP4 + PNG + .SRT + VO)…`,
    });

    try {
      const zipBlob = await exportBatchToZip(
        items,
        ratio,
        durationPreset,
        archetype,
        (p) => setExportProgress(p),
        controller.signal,
        brandTheme,
        lang
      );
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const ratioTag = ratio === '9:16' ? '9x16' : '16x9';
      const filename = `lbp-batch-${items.length}video-${ratioTag}-${stamp}.zip`;
      triggerBrowserDownload(zipBlob, filename);
      setNotice({ type: 'success', message: `${t.zipSuccessNotice} (${filename})` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal merender batch .ZIP.',
      });
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
      setTimeout(() => setExportProgress(null), 1600);
    }
  };

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-[#f6f5f1] text-[#0a0f1e]">
      <div className="mx-auto grid h-full max-w-[1380px] grid-cols-1 lg:grid-cols-12 gap-5 px-4 sm:px-6 py-4">
        {/* LEFT COLUMN: 9:16 / 16:9 Canvas Preview + Primary Action Buttons */}
        <section
          className={`${
            ratio === '16:9' ? 'lg:col-span-6' : 'lg:col-span-5'
          } flex flex-col min-h-0 rounded-2xl border border-[#e3dfd5] bg-[#faf9f5] p-4`}
        >
          <ReelsPreviewStage
            studioMode={studioMode}
            script={activeScript}
            productConfig={productConfig}
            productImages={productImages}
            brandTheme={brandTheme}
            plan={activePlan}
            ratio={ratio}
            seekRequestSec={seekRequestSec}
            isExporting={isExporting}
            exportProgress={exportProgress}
            t={t}
            onDownloadMp4={handleDownloadMp4}
            onDownloadWebm={handleDownloadWebm}
            exportSupport={exportSupport}
            onDownloadCover={handleDownloadCover}
            onDownloadZip={handleDownloadSingleZip}
            onCancelExport={handleCancelExport}
            previewLabel={previewLabel}
          />
        </section>

        {/* RIGHT COLUMN — MODE HARIAN (Ultra-Clean, Zero Page Scroll) */}
        <section
          className={`${
            ratio === '16:9' ? 'lg:col-span-6' : 'lg:col-span-7'
          } flex flex-col justify-between gap-3.5 min-h-0 rounded-2xl border border-[#e3dfd5] bg-[#faf9f5] p-4 sm:p-5`}
        >
          {/* 1. Brand Header + PWA Install + Instant [ ID | EN ] Toggle */}
          <header className="flex items-center justify-between gap-3 border-b border-[#e5e1d7] pb-3 shrink-0">
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-[#0a0f1e] truncate">
                {t.brandTitle}
              </h1>
              <p className="text-[11px] font-mono text-[#6d6a62] truncate">{t.brandSubtitle}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallBanner t={t} />

              {/* Instant Bilingual Switcher [ ID | EN ] */}
              <div
                role="group"
                aria-label="Language switch"
                className="inline-flex items-center rounded-lg border border-[#ddd8cd] bg-[#ebe7dd] p-0.5 font-mono text-xs font-semibold"
              >
                {(['id', 'en'] as StudioLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`rounded-md px-2.5 py-1 uppercase transition-colors ${
                      lang === code
                        ? 'bg-[#0a0f1e] text-[#c9a84c]'
                        : 'text-[#545b6b] hover:text-[#0a0f1e]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {/* 1b. Compact Mode Switch: [ Edukasi / Teks ] | [ Produk / Affiliate ] | [ Teks Siap Posting ] */}
          <div
            role="tablist"
            aria-label="Studio Mode"
            className="grid grid-cols-3 gap-1 rounded-xl border border-[#ddd8cd] bg-[#ebe7dd] p-1 shrink-0"
          >
            {(
              [
                { id: 'education', label: t.modeEducation },
                { id: 'product', label: t.modeProduct },
                { id: 'posting', label: lang === 'id' ? 'Teks Siap Posting' : 'Post Copy Pack' },
              ] as const
            ).map((m) => {
              const active = rightTab === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={isExporting && m.id !== 'posting'}
                  onClick={() => {
                    setRightTab(m.id);
                    if (m.id === 'education' || m.id === 'product') {
                      setStudioMode(m.id);
                      setSeekRequestSec(m.id === 'product' ? 1.8 : 0.8);
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-[#0a0f1e] text-[#c9a84c] shadow-xs'
                      : 'text-[#545b6b] hover:text-[#0a0f1e]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Compact Inline Notice (only shown when active) */}
          {notice && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium shrink-0 ${
                notice.type === 'success'
                  ? 'border-[#1e825c]/35 bg-[#1e825c]/[0.08] text-[#145c41]'
                  : 'border-[#e84c4c]/40 bg-[#e84c4c]/[0.08] text-[#991b1b]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {notice.type === 'success' ? (
                  <Check className="h-3.5 w-3.5 text-[#1e825c] shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#e84c4c] shrink-0" />
                )}
                <span className="truncate">{notice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label={t.close}
                className="rounded p-0.5 hover:bg-black/5 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* 2. Mode Workspace: Education | Product / Affiliate | Teks Siap Posting */}
          {rightTab === 'posting' ? (
            <PostingPackPanel
              lang={lang}
              sourceMode={studioMode}
              script={activeScript}
              productConfig={productConfig}
            />
          ) : rightTab === 'education' ? (
            <div className="flex flex-1 flex-col gap-3 min-h-0">
              {/* Compact File Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isExporting) setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  if (isExporting) return;
                  void handleUploadFile(e.dataTransfer.files?.[0]);
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-2.5 transition-colors shrink-0 ${
                  isDraggingFile
                    ? 'border-[#c9a84c] bg-[#c9a84c]/10'
                    : 'border-[#cfc8ba] bg-white hover:border-[#0a0f1e]/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.json,.csv,text/plain,text/markdown,application/json,text/csv"
                  className="hidden"
                  disabled={isExporting}
                  onChange={(e) => {
                    void handleUploadFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0a0f1e] truncate">{t.uploadTitle}</p>
                  <p className="text-[11px] text-[#6d6a62] truncate">{t.uploadHint}</p>
                </div>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a0f1e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#192340] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5 text-[#c9a84c]" />
                  {t.chooseFile}
                </button>
              </div>

              {/* Quick Paste Textarea + Terapkan */}
              <div className="flex flex-1 flex-col gap-2 min-h-0">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <label
                    htmlFor="daily-quick-paste"
                    className="text-xs font-bold text-[#0a0f1e]"
                  >
                    {t.quickPasteTitle}
                  </label>
                  <button
                    type="button"
                    onClick={handleApplyQuickPaste}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a0f1e] px-3.5 py-1.5 text-xs font-semibold text-[#c9a84c] hover:bg-[#192340] transition-colors whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.applyQuickPaste}
                  </button>
                </div>

                <textarea
                  id="daily-quick-paste"
                  maxLength={INPUT_LIMITS.quickPaste}
                  value={draftPasteText}
                  onChange={(e) => setDraftPasteText(e.target.value)}
                  placeholder={t.quickPastePlaceholder}
                  className="min-h-[120px] flex-1 w-full resize-none rounded-xl border border-[#ddd8cd] bg-white px-3.5 py-3 font-mono text-xs leading-relaxed text-[#0a0f1e] placeholder:text-[#9c9689] focus:border-[#0a0f1e] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <ProductModePanel
              config={productConfig}
              isExporting={isExporting}
              t={t}
              onChangeConfig={setProductConfig}
              onAddPhotos={handleAddProductPhotos}
              onRemovePhoto={handleRemoveProductPhoto}
            />
          )}

          {/* 3. Compact Active Summary Card + 1-Click "Salin Naskah VO" & "Unduh Contoh .TXT" */}
          <div className="rounded-xl border border-[#e3dfd5] bg-white p-3 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-[#0a0f1e] whitespace-nowrap">
                  {studioMode === 'product' ? t.modeProduct : t.activeScriptTitle}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#6d6a62] truncate">
                  {studioMode === 'product'
                    ? `${productConfig.photos.length} foto · ${formatTimecode(activePlan.totalDurationSec)} · ${brandTheme.watermark}`
                    : `${activeScript.blocks.length} ${t.blocksLabel} · ${formatTimecode(activePlan.totalDurationSec)} · ${VIDEO_SPEC.ratios[ratio].shortLabel}`}
                </span>
              </div>

              {studioMode === 'education' && hookJargon.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setAdvancedOpen(true)}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#b42318] hover:underline whitespace-nowrap shrink-0"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t.qcWarnShort}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1e825c] whitespace-nowrap shrink-0">
                  <Check className="h-3 w-3" />
                  {t.qcPassedShort}
                </span>
              )}
            </div>

            <p className="line-clamp-1 text-xs font-medium text-[#0a0f1e] leading-snug">
              {studioMode === 'product'
                ? `${productConfig.productName} — ${productConfig.pricePromo}`
                : activeScript.hook}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleCopyVoScript}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f4f1ea] border border-[#ddd8cd] px-3 py-1.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#ebe5d8] transition-colors whitespace-nowrap"
              >
                {voCopied ? (
                  <Check className="h-3.5 w-3.5 text-[#1e825c]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#8c6d1f]" />
                )}
                {voCopied ? t.copiedVoScript : t.copyVoScript}
              </button>

              {studioMode === 'education' && (
                <button
                  type="button"
                  onClick={handleDownloadSampleTxt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ddd8cd] bg-white px-3 py-1.5 text-xs font-medium text-[#545b6b] hover:bg-[#f4f1ea] hover:text-[#0a0f1e] transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.downloadSampleTxt}
                </button>
              )}
            </div>
          </div>

          {/* 4. Bottom Dock: 2 Clean Buttons — "Batching 1 Pekan" & "Atur Lanjutan" */}
          <div className="grid grid-cols-2 gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setBatchOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0a0f1e] bg-white px-4 py-2.5 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea] transition-colors whitespace-nowrap"
            >
              <Archive className="h-4 w-4 text-[#8c6d1f]" />
              {t.weeklyBatchBtn}
            </button>

            <button
              type="button"
              onClick={() => setAdvancedOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a0f1e] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#192340] transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#c9a84c]" />
              {t.advancedBtn}
            </button>
          </div>
        </section>
      </div>

      {/* Hidden Slide-Over Sheet: "Atur Lanjutan" (3 Tabs + Multi-Preset Brand Kit) */}
      <AdvancedDrawer
        open={advancedOpen}
        lang={lang}
        t={t}
        script={activeScript}
        plan={activePlan}
        ratio={ratio}
        durationPreset={durationPreset}
        archetype={archetype}
        brandKit={brandKit}
        isExporting={isExporting}
        onClose={() => setAdvancedOpen(false)}
        onChangeRatio={setRatio}
        onChangeDuration={setDurationPreset}
        onChangeArchetype={setArchetype}
        onChangeBrandKit={setBrandKit}
        onUpdateScript={handleSyncScriptFromDrawer}
        onJumpToTime={(sec) => setSeekRequestSec(sec + Math.random() * 0.0001)}
      />

      {/* Hidden Slide-Over Sheet: "Batching 1 Pekan" */}
      <BatchDrawer
        open={batchOpen}
        rawBatchText={rawBatchText}
        defaultTagPill={parsedSingleScript.tagPill}
        ratio={ratio}
        durationPreset={durationPreset}
        isExporting={isExporting}
        activePreviewIndex={batchPreviewItem?.index ?? null}
        t={t}
        onClose={() => setBatchOpen(false)}
        onChangeBatchText={(next) => {
          setRawBatchText(next);
          setBatchPreviewItem(null);
        }}
        onPreviewBatchItem={(item) => {
          setBatchPreviewItem(item);
          setSeekRequestSec(0.5 + Math.random() * 0.0001);
        }}
        onRenderBatchZip={handleRenderBatchZip}
      />

      {/* Safari iOS/iPadOS Long-Press Save-to-Photos PNG Modal */}
      <CoverPreviewModal
        imageUrl={coverModal?.url ?? null}
        filename={coverModal?.filename ?? ''}
        ratio={ratio}
        t={t}
        onClose={() => {
          if (coverModal?.url) URL.revokeObjectURL(coverModal.url);
          setCoverModal(null);
        }}
        onDownload={() => {
          if (coverModal) {
            triggerBrowserDownload(coverModal.blob, coverModal.filename);
          }
        }}
      />
    </div>
  );
}
