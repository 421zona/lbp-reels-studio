import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Download,
  Eye,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  foleyPlayer,
  RenderedMasterAudio,
  renderSharedMasterAudio,
} from '../audio/foleyEngine';
import { renderProductFrame } from '../canvas/productRenderer';
import { renderStudioFrame } from '../canvas/reelsRenderer';
import { ExportProgress } from '../export/videoExporter';
import { ExportSupport } from '../export/exportSupport';
import { StudioStrings } from '../i18n/translations';
import {
  AspectRatioId,
  formatTimecode,
  ProductAffiliateConfig,
  ResolvedBrandTheme,
  StudioMode,
  StudioScript,
  TimelinePlan,
  VIDEO_SPEC,
} from '../types/studio';

interface ReelsPreviewStageProps {
  studioMode: StudioMode;
  script: StudioScript;
  productConfig: ProductAffiliateConfig;
  productImages: Record<string, HTMLImageElement>;
  brandTheme: ResolvedBrandTheme;
  plan: TimelinePlan;
  ratio: AspectRatioId;
  seekRequestSec: number | null;
  isExporting: boolean;
  exportProgress: ExportProgress | null;
  t: StudioStrings;
  onDownloadMp4: () => void;
  onDownloadWebm: () => void;
  exportSupport: ExportSupport | null;
  onDownloadCover: () => void;
  onDownloadZip: () => void;
  onCancelExport: () => void;
  previewLabel?: string;
}

export function ReelsPreviewStage({
  studioMode,
  script,
  productConfig,
  productImages,
  brandTheme,
  plan,
  ratio,
  seekRequestSec,
  isExporting,
  exportProgress,
  t,
  onDownloadMp4,
  onDownloadWebm,
  exportSupport,
  onDownloadCover,
  onDownloadZip,
  onCancelExport,
  previewLabel,
}: ReelsPreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [timeSec, setTimeSec] = useState<number>(0.8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [fontsReady, setFontsReady] = useState<boolean>(false);

  const ratioCfg = VIDEO_SPEC.ratios[ratio];
  const [masterAudio, setMasterAudio] = useState<{
    plan: TimelinePlan;
    rendered: RenderedMasterAudio;
  } | null>(null);

  const timeRef = useRef<number>(timeSec);
  const mutedRef = useRef<boolean>(isMuted);
  const planRef = useRef<TimelinePlan>(plan);
  const masterRef = useRef<{ plan: TimelinePlan; rendered: RenderedMasterAudio } | null>(null);

  timeRef.current = timeSec;
  mutedRef.current = isMuted;
  planRef.current = plan;
  masterRef.current = masterAudio;

  // Render the exact shared OfflineAudioContext 44.1kHz master buffer lazily when playback is active
  // (avoids allocating WebAudio/OfflineAudioContext on initial page mount prior to user interaction)
  useEffect(() => {
    if (!isPlaying) return;
    if (masterRef.current && masterRef.current.plan === plan) return;

    let cancelled = false;
    void renderSharedMasterAudio(plan, VIDEO_SPEC.sampleRate)
      .then((rendered) => {
        if (!cancelled) {
          const entry = { plan, rendered };
          masterRef.current = entry;
          setMasterAudio(entry);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isPlaying, plan]);

  useEffect(() => {
    foleyPlayer.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    return () => {
      foleyPlayer.stopMaster();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (active) setFontsReady(true);
        })
        .catch(() => {
          if (active) setFontsReady(true);
        });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (timeRef.current > plan.totalDurationSec) {
      setTimeSec(0);
      timeRef.current = 0;
    }
  }, [plan.totalDurationSec]);

  useEffect(() => {
    if (seekRequestSec !== null && Number.isFinite(seekRequestSec)) {
      const clamped = Math.max(0, Math.min(plan.totalDurationSec, seekRequestSec));
      setTimeSec(clamped);
      timeRef.current = clamped;
      if (isPlaying && masterRef.current && masterRef.current.plan === plan) {
        foleyPlayer.playMasterFrom(masterRef.current.rendered, clamped, mutedRef.current);
      }
    }
  }, [seekRequestSec, plan, isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!ctx) return;
    try {
      if (studioMode === 'product') {
        renderProductFrame(ctx, productConfig, plan, ratio, timeSec, {
          showSafeZone,
          brandTheme,
          images: productImages,
        });
      } else {
        renderStudioFrame(ctx, script, plan, ratio, timeSec, {
          showSafeZone,
          brandTheme,
        });
      }
    } catch {
      // Keep UI responsive during ratio or mode change
    }
  }, [studioMode, script, productConfig, productImages, brandTheme, plan, ratio, timeSec, showSafeZone, fontsReady]);

  useEffect(() => {
    if (!isPlaying) {
      foleyPlayer.stopMaster();
      return;
    }

    if (masterRef.current && masterRef.current.plan === plan) {
      foleyPlayer.playMasterFrom(masterRef.current.rendered, timeRef.current, mutedRef.current);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      try {
        const dt = Math.max(0, Math.min((now - lastTs) / 1000, 0.1));
        lastTs = now;

        const prevT = Math.max(0, timeRef.current);
        const totalDur = Math.max(1, planRef.current.totalDurationSec);
        let nextT = prevT + dt;

        if (nextT >= totalDur) {
          nextT = nextT % totalDur;
        }

        nextT = Math.max(0, nextT);
        timeRef.current = nextT;
        setTimeSec(nextT);
      } catch {
        // Keep preview loop resilient
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      foleyPlayer.stopMaster();
    };
  }, [isPlaying, masterAudio, plan]);

  const activeSegment =
    plan.segments.find((s) => timeSec >= s.startSec && timeSec < s.endSec) ??
    plan.segments[plan.segments.length - 1];

  const handleTogglePlay = () => {
    if (!isPlaying) {
      foleyPlayer.unlock();
      if (timeSec >= plan.totalDurationSec - 0.05) {
        setTimeSec(0);
        timeRef.current = 0;
      }
    }
    setIsPlaying((p) => !p);
  };

  const handleScrub = (val: number) => {
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(0, Math.min(plan.totalDurationSec, val));
    setTimeSec(clamped);
    timeRef.current = clamped;
    if (isPlaying && masterRef.current && masterRef.current.plan === plan) {
      foleyPlayer.playMasterFrom(masterRef.current.rendered, clamped, mutedRef.current);
    }
  };

  const handleRestart = () => {
    foleyPlayer.unlock();
    setTimeSec(0);
    timeRef.current = 0;
    if (isPlaying && masterRef.current && masterRef.current.plan === plan) {
      foleyPlayer.playMasterFrom(masterRef.current.rendered, 0, mutedRef.current);
    }
    setIsPlaying(true);
  };

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      {/* Compact Top Monitor Strip */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-2 text-xs font-mono tabular-nums text-[#545b6b]">
          <span className="font-semibold text-[#0a0f1e]">{ratio}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{previewLabel || activeSegment?.label}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            title={isMuted ? t.foleyMuted : t.foleyOn}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isMuted
                ? 'border-[#e84c4c]/40 bg-[#e84c4c]/10 text-[#b42318]'
                : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
            }`}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[#1e825c]" />}
          </button>

          <button
            type="button"
            onClick={() => setShowSafeZone((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              showSafeZone
                ? 'border-[#c9a84c] bg-[#0a0f1e] text-[#c9a84c]'
                : 'border-[#ddd8cd] bg-white text-[#0a0f1e] hover:bg-[#f4f1ea]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {t.safeZone}
          </button>
        </div>
      </div>

      {/* Responsive Full-Bleed Sharp-Corner Canvas Stage (Zero Outer Frame / Zero Grid) */}
      <div className="flex flex-1 min-h-0 items-center justify-center">
        <div
          className={`bg-[#0a0f1e] shadow-md overflow-hidden flex items-center justify-center ${
            ratio === '9:16'
              ? 'h-full max-h-[64dvh] aspect-[9/16] max-w-full'
              : 'w-full max-w-[640px] aspect-[16/9] max-h-[58dvh]'
          }`}
        >
          <canvas
            key={ratio}
            ref={canvasRef}
            width={ratioCfg.width}
            height={ratioCfg.height}
            onClick={handleTogglePlay}
            className="block h-full w-full cursor-pointer object-contain"
          />
        </div>
      </div>

      {/* Compact Scrubber + Action Buttons */}
      <div className="shrink-0 space-y-2.5 rounded-xl border border-[#e3dfd5] bg-white p-3">
        {/* Scrubber Row */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#6d6a62]">
            <span className="font-semibold text-[#0a0f1e]">
              {formatTimecode(timeSec)} / {formatTimecode(plan.totalDurationSec)}
            </span>
            <span className="truncate max-w-[60%] text-right">
              {activeSegment?.motionLabel || activeSegment?.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={plan.totalDurationSec}
              step={1 / plan.fps}
              value={Math.min(timeSec, plan.totalDurationSec)}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              aria-label="Timeline scrubber"
              className="studio-scrubber flex-1"
            />
            <button
              type="button"
              onClick={handleRestart}
              title="0.0s"
              className="rounded-md border border-[#ddd8cd] bg-[#faf9f5] p-1 text-[#0a0f1e] hover:bg-[#f4f1ea]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Export Progress (only visible during active render) */}
        {isExporting && exportProgress && (
          <div className="rounded-lg border border-[#c9a84c]/45 bg-[#f4f1ea] px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-[#0a0f1e] truncate">{exportProgress.label}</span>
              <span className="font-mono font-semibold tabular-nums text-[#0a0f1e] shrink-0">
                {exportProgress.percent}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded bg-[#e3dfd5]">
                <div
                  className="h-full bg-[#1e825c] transition-all duration-150"
                  ref={(el) => {
                    if (el) el.style.width = `${exportProgress.percent}%`;
                  }}
                />
              </div>
              <button
                type="button"
                onClick={onCancelExport}
                className="inline-flex items-center gap-1 rounded border border-[#e84c4c]/40 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#b42318] hover:bg-[#e84c4c]/10"
              >
                <Square className="h-2.5 w-2.5" />
                {t.cancelRender}
              </button>
            </div>
          </div>
        )}

        {/* Pemberitahuan dukungan unduhan (M2): tampil sebelum tombol ditekan */}
        {exportSupport && !exportSupport.mp4 && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 rounded-lg border border-[#c9a84c]/45 bg-[#fdf8ec] px-3 py-2 text-[11px] leading-snug text-[#0a0f1e]"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#8c6d1f]" />
            <span>{exportSupport.webm ? t.mp4UnsupportedNotice : t.webmUnavailableNotice}</span>
          </div>
        )}

        {/* 2 Primary Actions: Putar & Unduh MP4 */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0a0f1e] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#182340] transition-colors whitespace-nowrap"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 text-[#c9a84c]" />
            ) : (
              <Play className="h-4 w-4 text-[#c9a84c]" />
            )}
            {isPlaying ? t.pause : t.play}
          </button>

          <button
            type="button"
            disabled={isExporting || (exportSupport !== null && !exportSupport.mp4)}
            onClick={onDownloadMp4}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1e825c] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#176849] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {t.downloadMp4}
          </button>
        </div>

        {/* Jalur cadangan WebM (M2): hanya tampil bila MP4 tidak didukung */}
        {exportSupport && !exportSupport.mp4 && exportSupport.webm && (
          <button
            type="button"
            disabled={isExporting}
            onClick={onDownloadWebm}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1e825c] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#176849] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {t.downloadWebm}
          </button>
        )}

        {/* Secondary Row: Unduh Cover 4:5 (or Thumbnail 16:9) + 1-Click Paket .ZIP */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={onDownloadCover}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#ddd8cd] bg-[#faf9f5] px-3 py-2 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[#8c6d1f]" />
            {ratio === '9:16' ? t.downloadCover45 : t.downloadThumb169}
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={onDownloadZip}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0a0f1e]/25 bg-white px-3 py-2 text-xs font-semibold text-[#0a0f1e] hover:bg-[#f4f1ea] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Archive className="h-3.5 w-3.5 text-[#0a0f1e]" />
            {t.downloadZipPack}
          </button>
        </div>
      </div>
    </div>
  );
}
