import { Muxer, StreamTarget } from 'mp4-muxer';
import { createZipBlob, ZipEntryInput } from './zipBuilder';
import {
  encodeMonoWav,
  renderFullFoleyTrack,
  renderSharedMasterAudio,
} from '../audio/foleyEngine';
import { renderProductCoverCanvas, renderProductFrame } from '../canvas/productRenderer';
import { renderCoverOrThumbnailCanvas, renderStudioFrame } from '../canvas/reelsRenderer';
import {
  AspectRatioId,
  BatchScriptItem,
  buildTimelinePlan,
  DurationPresetId,
  generateCleanVoText,
  generateProductCleanVoText,
  generateProductSyncedSrt,
  generateSyncedSrt,
  MotionArchetypeId,
  ProductAffiliateConfig,
  ResolvedBrandTheme,
  slugifyFilename,
  StudioMode,
  StudioScript,
  TimelinePlan,
  VIDEO_SPEC,
} from '../types/studio';

export interface ExportProgress {
  phase: 'init' | 'video' | 'audio' | 'mux' | 'zip' | 'done';
  percent: number;
  label: string;
}

export interface ExportRenderOptions {
  mode?: StudioMode;
  productConfig?: ProductAffiliateConfig;
  productImages?: Record<string, HTMLImageElement>;
  brandTheme?: ResolvedBrandTheme;
}

export interface Mp4ExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  engine: 'webcodecs' | 'mediarecorder';
  hasAudio: boolean;
  audioNote?: string;
}

function drawExportFrame(
  ctx: CanvasRenderingContext2D,
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  timeSec: number,
  renderOpts?: ExportRenderOptions
): void {
  if (renderOpts?.mode === 'product' && renderOpts.productConfig) {
    renderProductFrame(ctx, renderOpts.productConfig, plan, ratio, timeSec, {
      showSafeZone: false,
      brandTheme: renderOpts.brandTheme,
      images: renderOpts.productImages,
    });
  } else {
    renderStudioFrame(ctx, script, plan, ratio, timeSec, {
      showSafeZone: false,
      brandTheme: renderOpts?.brandTheme,
    });
  }
}

/**
 * Low-RAM paged StreamTarget collector for mp4-muxer.
 * Stores chunked writes in independent 2 MiB pages and builds the final MP4 Blob
 * without allocating a single monolithic contiguous ArrayBuffer.
 */
class PagedStreamStore {
  private readonly pageSize = 2 * 1024 * 1024;
  private pages = new Map<number, Uint8Array>();
  private totalLength = 0;

  public write = (data: Uint8Array, position: number): void => {
    let remaining = data.byteLength;
    let srcOffset = 0;
    let destPos = position;

    while (remaining > 0) {
      const pageIdx = Math.floor(destPos / this.pageSize);
      const pageOffset = destPos % this.pageSize;
      const chunkLen = Math.min(remaining, this.pageSize - pageOffset);

      let page = this.pages.get(pageIdx);
      if (!page) {
        page = new Uint8Array(this.pageSize);
        this.pages.set(pageIdx, page);
      }

      page.set(data.subarray(srcOffset, srcOffset + chunkLen), pageOffset);
      srcOffset += chunkLen;
      destPos += chunkLen;
      remaining -= chunkLen;
    }

    if (position + data.byteLength > this.totalLength) {
      this.totalLength = position + data.byteLength;
    }
  };

  public toBlob(mimeType = 'video/mp4'): Blob {
    if (this.totalLength === 0) {
      return new Blob([], { type: mimeType });
    }
    const pageCount = Math.ceil(this.totalLength / this.pageSize);
    const parts: BlobPart[] = [];
    for (let i = 0; i < pageCount; i++) {
      const page = this.pages.get(i) ?? new Uint8Array(this.pageSize);
      const isLast = i === pageCount - 1;
      const validLen = isLast ? this.totalLength - i * this.pageSize : this.pageSize;
      const slice = validLen === page.byteLength ? page : page.subarray(0, validLen);
      parts.push(new Uint8Array(slice.buffer as ArrayBuffer, slice.byteOffset, slice.byteLength));
    }
    this.pages.clear();
    return new Blob(parts, { type: mimeType });
  }
}

async function resolveVideoConfig(ratio: AspectRatioId): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }
  const cfgDim = VIDEO_SPEC.ratios[ratio];
  const candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42001f'];
  const accelModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference', 'prefer-software'];
  const bitrate = ratio === '16:9' ? 7_500_000 : 6_000_000;

  for (const codec of candidates) {
    for (const hardwareAcceleration of accelModes) {
      const cfg: VideoEncoderConfig = {
        codec,
        width: cfgDim.width,
        height: cfgDim.height,
        bitrate,
        framerate: VIDEO_SPEC.fps,
        hardwareAcceleration,
        avc: { format: 'avc' },
      };
      try {
        const support = await VideoEncoder.isConfigSupported(cfg);
        if (support.supported && support.config) {
          return support.config;
        }
      } catch {
        // Try next candidate
      }
    }
  }
  return null;
}

interface ResolvedAudioConfig {
  config: AudioEncoderConfig;
  channels: number;
  sampleRate: number;
}

async function resolveAudioConfig(): Promise<ResolvedAudioConfig | null> {
  if (typeof AudioEncoder === 'undefined') return null;

  const attempts: Array<{ channels: number; sampleRate: number }> = [
    { channels: 1, sampleRate: 44100 },
    { channels: 2, sampleRate: 44100 },
    { channels: 1, sampleRate: 48000 },
    { channels: 2, sampleRate: 48000 },
  ];

  for (const attempt of attempts) {
    const cfg: AudioEncoderConfig = {
      codec: 'mp4a.40.2',
      numberOfChannels: attempt.channels,
      sampleRate: attempt.sampleRate,
      bitrate: 128_000,
    };
    try {
      const support = await AudioEncoder.isConfigSupported(cfg);
      if (support.supported && support.config) {
        return {
          config: support.config,
          channels: attempt.channels,
          sampleRate: attempt.sampleRate,
        };
      }
    } catch {
      // Try next audio configuration
    }
  }
  return null;
}

/**
 * Safari iOS/iPadOS & universal MediaRecorder fallback:
 * Captures canvas stream + mixes True-Silence Foley AudioBufferSourceNodes live
 * into MediaStreamAudioDestinationNode so Safari records native MP4 (or WebM) with audio.
 */
async function exportVideoViaMediaRecorder(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  renderOpts?: ExportRenderOptions
): Promise<Mp4ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error(
      'Browser ini tidak mendukung WebCodecs maupun MediaRecorder untuk ekspor video. Gunakan Safari iOS 16+ atau Chrome terbaru.'
    );
  }

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new Error('Render dibatalkan oleh pengguna.');
    }
  };

  const cfgDim = VIDEO_SPEC.ratios[ratio];
  const canvas = document.createElement('canvas');
  canvas.width = cfgDim.width;
  canvas.height = cfgDim.height;
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat menginisialisasi Canvas 2D untuk perekaman.');
  }

  // Render first frame before captureStream starts
  drawExportFrame(ctx, script, plan, ratio, 0, renderOpts);

  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Perangkat ini tidak mendukung captureStream pada Canvas untuk perekaman video.');
  }
  const canvasStream = canvas.captureStream(plan.fps);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  // Mix the exact shared OfflineAudioContext master audio buffer into MediaStreamAudioDestinationNode
  let audioCtx: AudioContext | null = null;
  let hasAudio = false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (typeof AudioCtx === 'function') {
      try {
        audioCtx = new AudioCtx({ sampleRate: VIDEO_SPEC.sampleRate });
      } catch {
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const masterAudio = await renderSharedMasterAudio(plan, audioCtx.sampleRate);
      const dest = audioCtx.createMediaStreamDestination();
      const baseAudioTime = audioCtx.currentTime + 0.05;

      const buf = audioCtx.createBuffer(1, masterAudio.samples.length, audioCtx.sampleRate);
      buf.getChannelData(0).set(masterAudio.samples);

      const masterSrc = audioCtx.createBufferSource();
      masterSrc.buffer = buf;
      masterSrc.connect(dest);
      masterSrc.start(baseAudioTime);

      for (const at of dest.stream.getAudioTracks()) {
        tracks.push(at);
      }
      hasAudio = dest.stream.getAudioTracks().length > 0;
    }
  } catch {
    hasAudio = false;
  }

  const combinedStream = new MediaStream(tracks);

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const selectedMime =
    typeof MediaRecorder.isTypeSupported === 'function'
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
      : '';
  const isMp4 = selectedMime.includes('mp4') || selectedMime === '';

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(
    combinedStream,
    selectedMime
      ? { mimeType: selectedMime, videoBitsPerSecond: ratio === '16:9' ? 6_500_000 : 5_000_000 }
      : undefined
  );

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stoppedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: selectedMime || (isMp4 ? 'video/mp4' : 'video/webm') }));
    };
    recorder.onerror = () => {
      reject(new Error('Gagal merekam video melalui MediaRecorder.'));
    };
  });

  onProgress?.({
    phase: 'video',
    percent: 4,
    label: `Mode Kompatibilitas Safari/MediaRecorder (${plan.totalDurationSec.toFixed(1)}d)…`,
  });

  recorder.start(250);
  const startPerf = performance.now();

  try {
    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (signal?.aborted) {
          reject(new Error('Render dibatalkan oleh pengguna.'));
          return;
        }
        const elapsedSec = (performance.now() - startPerf) / 1000;
        const clampedT = Math.min(plan.totalDurationSec, elapsedSec);
        drawExportFrame(ctx, script, plan, ratio, clampedT, renderOpts);

        const pct = Math.min(95, Math.round(5 + (clampedT / plan.totalDurationSec) * 90));
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Merekam Safari/Native (${clampedT.toFixed(1)}d / ${plan.totalDurationSec.toFixed(1)}d)…`,
        });

        if (elapsedSec >= plan.totalDurationSec) {
          resolve();
        } else {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });

    checkAbort();
    onProgress?.({ phase: 'mux', percent: 97, label: 'Menyelesaikan rekaman video…' });
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    const blob = await stoppedPromise;
    onProgress?.({ phase: 'done', percent: 100, label: 'Video siap diunduh.' });

    return {
      blob,
      extension: isMp4 ? 'mp4' : 'webm',
      engine: 'mediarecorder',
      hasAudio,
      audioNote: hasAudio
        ? undefined
        : 'Video direkam via MediaRecorder tanpa trek audio; unduh trek Foley .WAV terpisah di Atur Lanjutan.',
    };
  } finally {
    try {
      if (recorder.state !== 'inactive') recorder.stop();
    } catch {
      // ignore
    }
    tracks.forEach((t) => t.stop());
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
  }
}

/**
 * High-speed WebCodecs + mp4-muxer StreamTarget exporter (15s up to 5 min / 9,000 frames).
 * Automatically falls back to MediaRecorder + live WebAudio Foley on Safari iOS/iPadOS
 * or whenever WebCodecs H.264 is unsupported.
 */
export async function exportVideoToMp4(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  renderOpts?: ExportRenderOptions
): Promise<Mp4ExportResult> {
  const checkAbort = () => {
    if (signal?.aborted) {
      throw new Error('Render dibatalkan oleh pengguna.');
    }
  };

  onProgress?.({ phase: 'init', percent: 1, label: 'Memuat font & mengecek akselerasi WebCodecs…' });
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  checkAbort();

  const videoConfig = await resolveVideoConfig(ratio);
  if (!videoConfig) {
    // Seamless Safari iOS/iPadOS automatic fallback
    return exportVideoViaMediaRecorder(script, plan, ratio, onProgress, signal, renderOpts);
  }

  const cfgDim = VIDEO_SPEC.ratios[ratio];
  const audioResolved = await resolveAudioConfig();

  const streamStore = new PagedStreamStore();
  const target = new StreamTarget({
    onData: (data, position) => {
      streamStore.write(data, position);
    },
    chunked: true,
    chunkSize: 2 * 1024 * 1024,
  });

  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: cfgDim.width,
      height: cfgDim.height,
      frameRate: plan.fps,
    },
    ...(audioResolved
      ? {
          audio: {
            codec: 'aac',
            numberOfChannels: audioResolved.channels,
            sampleRate: audioResolved.sampleRate,
          },
        }
      : {}),
    fastStart: false,
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (err) {
        encodeError = err instanceof Error ? err : new Error(String(err));
      }
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  let audioEncoder: AudioEncoder | null = null;
  if (audioResolved) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addAudioChunk(chunk, meta);
        } catch (err) {
          encodeError = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = cfgDim.width;
  canvas.height = cfgDim.height;
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat menginisialisasi Canvas 2D.');
  }

  const totalFrames = plan.totalFrames;
  const frameDurationUs = Math.round(1_000_000 / plan.fps);

  try {
    videoEncoder.configure(videoConfig);
    if (audioEncoder && audioResolved) {
      audioEncoder.configure(audioResolved.config);
    }

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      checkAbort();
      if (encodeError) throw encodeError;
      if (videoEncoder.state !== 'configured') {
        throw new Error('WEBCODECS_FALLBACK');
      }

      const timeSec = frameIdx / plan.fps;
      drawExportFrame(ctx, script, plan, ratio, timeSec, renderOpts);

      const timestamp = Math.round((frameIdx * 1_000_000) / plan.fps);
      const frame = new VideoFrame(canvas, {
        timestamp,
        duration: frameDurationUs,
      });

      try {
        videoEncoder.encode(frame, { keyFrame: frameIdx % (plan.fps * 2) === 0 });
      } finally {
        frame.close();
      }

      if (videoEncoder.encodeQueueSize > 6 || frameIdx % 12 === 0) {
        while (videoEncoder.encodeQueueSize > 6) {
          checkAbort();
          if (encodeError) throw encodeError;
          await new Promise((r) => setTimeout(r, 6));
        }
        const pct = Math.round(3 + (frameIdx / totalFrames) * 82);
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Stream frame ${frameIdx + 1}/${totalFrames} (${cfgDim.width}×${cfgDim.height} H.264)…`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (audioEncoder && audioResolved && typeof AudioData !== 'undefined') {
      onProgress?.({
        phase: 'audio',
        percent: 87,
        label: `Merender master audio OfflineAudioContext (${audioResolved.sampleRate / 1000}kHz)…`,
      });

      const sr = audioResolved.sampleRate;
      const masterAudio = await renderSharedMasterAudio(plan, sr);
      const masterSamples = masterAudio.samples;
      const totalSamples = masterSamples.length;
      const chunkFrames = 4096;

      for (let sampleOffset = 0; sampleOffset < totalSamples; sampleOffset += chunkFrames) {
        checkAbort();
        if (encodeError) throw encodeError;
        if (audioEncoder.state !== 'configured') break;

        const frames = Math.min(chunkFrames, totalSamples - sampleOffset);
        const planar = new Float32Array(frames * audioResolved.channels);
        const slice = masterSamples.subarray(sampleOffset, sampleOffset + frames);
        planar.set(slice, 0);
        if (audioResolved.channels === 2) {
          planar.set(slice, frames);
        }

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: sr,
          numberOfFrames: frames,
          numberOfChannels: audioResolved.channels,
          timestamp: Math.round((sampleOffset / sr) * 1_000_000),
          data: planar,
        });

        try {
          audioEncoder.encode(audioData);
        } finally {
          audioData.close();
        }

        if (audioEncoder.encodeQueueSize > 16) {
          while (audioEncoder.encodeQueueSize > 16) {
            if (encodeError) throw encodeError;
            await new Promise((r) => setTimeout(r, 5));
          }
          const audioPct = 88 + Math.round((sampleOffset / totalSamples) * 7);
          onProgress?.({
            phase: 'audio',
            percent: audioPct,
            label: `Encoding AAC identik Live Preview (${Math.round((sampleOffset / totalSamples) * 100)}%)…`,
          });
        }
      }
    }

    onProgress?.({ phase: 'mux', percent: 96, label: 'Finalisasi StreamTarget MP4…' });
    if (videoEncoder.state === 'configured') {
      await videoEncoder.flush();
    }
    if (videoEncoder.state !== 'closed') {
      videoEncoder.close();
    }

    if (audioEncoder) {
      if (audioEncoder.state === 'configured') {
        await audioEncoder.flush();
      }
      if (audioEncoder.state !== 'closed') {
        audioEncoder.close();
      }
    }

    if (encodeError) throw encodeError;

    muxer.finalize();
    const blob = streamStore.toBlob('video/mp4');
    onProgress?.({ phase: 'done', percent: 100, label: 'MP4 siap diunduh.' });

    return {
      blob,
      extension: 'mp4',
      engine: 'webcodecs',
      hasAudio: Boolean(audioResolved),
      audioNote: audioResolved
        ? undefined
        : 'Encoder AAC tidak tersedia; video diekspor tanpa audio. Unduh trek Foley .WAV di Atur Lanjutan.',
    };
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }

    if (signal?.aborted) {
      throw new Error('Render dibatalkan oleh pengguna.');
    }

    // Automatic seamless fallback to Safari/MediaRecorder if WebCodecs fails mid-flight
    if (typeof MediaRecorder !== 'undefined') {
      return exportVideoViaMediaRecorder(script, plan, ratio, onProgress, signal, renderOpts);
    }

    throw err;
  }
}

/**
 * Exports Cover IG 4:5 (1080x1350 PNG) in 9:16 mode, or Thumbnail 16:9 (1920x1080 PNG) in 16:9 mode.
 */
export async function exportCoverOrThumbnailPng(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  renderOpts?: ExportRenderOptions
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const coverCanvas =
    renderOpts?.mode === 'product' && renderOpts.productConfig
      ? renderProductCoverCanvas(
          renderOpts.productConfig,
          plan,
          ratio,
          renderOpts.brandTheme,
          renderOpts.productImages
        )
      : renderCoverOrThumbnailCanvas(script, plan, ratio, renderOpts?.brandTheme);
  return new Promise<Blob>((resolve, reject) => {
    coverCanvas.toBlob((blob) => {
      if (!blob) reject(new Error('Gagal menghasilkan file PNG.'));
      else resolve(blob);
    }, 'image/png');
  });
}

/**
 * Single-Video 1-Click Complete ZIP Bundle:
 * 1) Video (.mp4 / .webm)
 * 2) Cover IG 4:5 (1080x1350 .png) or Thumbnail YouTube 16:9 (.png)
 * 3) Auto-synced Subtitle (.srt)
 * 4) Pure VO Script (.txt) with ZERO "VO:" prefixes and ZERO timestamps
 */
export async function exportSinglePackageZip(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  renderOpts?: ExportRenderOptions
): Promise<{ blob: Blob; filename: string; engine: 'webcodecs' | 'mediarecorder' }> {
  const isProduct = renderOpts?.mode === 'product' && Boolean(renderOpts.productConfig);
  const slugSource = isProduct && renderOpts?.productConfig ? renderOpts.productConfig.productName : script.hook;
  const slug = slugifyFilename(slugSource, 'lbp-studio');
  const ratioTag = ratio === '9:16' ? '9x16' : '16x9';
  const coverSuffix = ratio === '9:16' ? 'cover-4x5' : 'thumbnail-16x9';

  const videoRes = await exportVideoToMp4(
    script,
    plan,
    ratio,
    (p) => {
      onProgress?.({
        phase: p.phase,
        percent: Math.round(p.percent * 0.86),
        label: p.label,
      });
    },
    signal,
    renderOpts
  );

  onProgress?.({
    phase: 'mux',
    percent: 90,
    label: `Membuat ${VIDEO_SPEC.ratios[ratio].coverLabel}, .SRT & Naskah VO…`,
  });

  const coverPng = await exportCoverOrThumbnailPng(script, plan, ratio, renderOpts);
  const srtText =
    isProduct && renderOpts?.productConfig
      ? generateProductSyncedSrt(renderOpts.productConfig, plan)
      : generateSyncedSrt(script, plan);
  const voText =
    isProduct && renderOpts?.productConfig
      ? generateProductCleanVoText(renderOpts.productConfig)
      : generateCleanVoText(script);

  const entries: ZipEntryInput[] = [
    { path: `${slug}-${ratioTag}.${videoRes.extension}`, data: videoRes.blob },
    { path: `${slug}-${coverSuffix}.png`, data: coverPng },
    { path: `${slug}.srt`, data: srtText },
    { path: `${slug}-naskah-vo.txt`, data: voText },
  ];

  if (!videoRes.hasAudio) {
    const wavBlob = encodeMonoWav(renderFullFoleyTrack(plan));
    entries.push({ path: `${slug}-foley-44k1-mono.wav`, data: wavBlob });
  }

  onProgress?.({ phase: 'zip', percent: 94, label: 'Mengemas paket lengkap .ZIP…' });
  const zipBlob = await createZipBlob(entries, (pct) => {
    onProgress?.({
      phase: 'zip',
      percent: Math.round(94 + (pct / 100) * 6),
      label: `Mengemas paket .ZIP (${pct}%)…`,
    });
  });

  onProgress?.({ phase: 'done', percent: 100, label: 'Paket .ZIP siap diunduh.' });
  return {
    blob: zipBlob,
    filename: `lbp-paket-${ratioTag}-${slug}.zip`,
    engine: videoRes.engine,
  };
}

/**
 * Bulk Batching 1 Pekan Exporter:
 * Packages ALL videos into 1 .ZIP containing per-video:
 * 1) Video (.mp4/.webm), 2) Cover/Thumbnail (.png), 3) Synced Subtitle (.srt), 4) Pure VO Script (.txt).
 */
export async function exportBatchToZip(
  items: BatchScriptItem[],
  ratio: AspectRatioId,
  durationPreset: DurationPresetId,
  archetype: MotionArchetypeId = 'AUTO',
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  brandTheme?: ResolvedBrandTheme
): Promise<Blob> {
  if (items.length === 0) {
    throw new Error('Tidak ada naskah valid untuk dirender.');
  }

  const entries: ZipEntryInput[] = [];
  const cfgDim = VIDEO_SPEC.ratios[ratio];
  const coverFolder = ratio === '9:16' ? 'covers-4x5' : 'thumbnails-16x9';
  const coverSuffix = ratio === '9:16' ? 'cover-4x5' : 'thumbnail-16x9';
  const renderOpts: ExportRenderOptions = { mode: 'education', brandTheme };

  const manifestLines: string[] = [
    'LBP REELS STUDIO — PAKET BATCH PRODUKSI 1 PEKAN',
    `Akun: ${brandTheme?.watermark || VIDEO_SPEC.brandHandle}`,
    `Rasio: ${cfgDim.label} (${cfgDim.width}×${cfgDim.height}, 30 fps)`,
    `Preset Durasi: ${durationPreset} | Archetype: ${archetype}`,
    `Jumlah Video: ${items.length}`,
    '',
  ];

  for (let i = 0; i < items.length; i++) {
    if (signal?.aborted) {
      throw new Error('Batch render dibatalkan oleh pengguna.');
    }

    const item = items[i];
    const styledScript: StudioScript = { ...item.script, archetype };
    const plan = buildTimelinePlan(styledScript, durationPreset);
    const basePct = (i / items.length) * 92;
    const spanPct = 92 / items.length;

    const mp4Res = await exportVideoToMp4(
      styledScript,
      plan,
      ratio,
      (p) => {
        const overall = Math.round(basePct + (p.percent / 100) * spanPct * 0.88);
        onProgress?.({
          phase: 'video',
          percent: overall,
          label: `[${i + 1}/${items.length}] ${plan.totalDurationSec.toFixed(1)}d · ${p.label}`,
        });
      },
      signal,
      renderOpts
    );

    entries.push({ path: `videos/${item.slug}.${mp4Res.extension}`, data: mp4Res.blob });

    if (!mp4Res.hasAudio) {
      const wavBlob = encodeMonoWav(renderFullFoleyTrack(plan));
      entries.push({ path: `audio-wav/${item.slug}-foley-44k1-mono.wav`, data: wavBlob });
    }

    onProgress?.({
      phase: 'mux',
      percent: Math.round(basePct + spanPct * 0.94),
      label: `[${i + 1}/${items.length}] Membuat Cover, .SRT & Naskah VO…`,
    });

    const coverPng = await exportCoverOrThumbnailPng(styledScript, plan, ratio, renderOpts);
    const srtText = generateSyncedSrt(styledScript, plan);
    const voText = generateCleanVoText(styledScript);

    entries.push({ path: `${coverFolder}/${item.slug}-${coverSuffix}.png`, data: coverPng });
    entries.push({ path: `subtitles-srt/${item.slug}.srt`, data: srtText });
    entries.push({ path: `naskah-vo/${item.slug}-vo.txt`, data: voText });

    manifestLines.push(
      `#${String(item.index).padStart(2, '0')} | Durasi: ${plan.totalDurationSec.toFixed(1)}d | Tag: ${styledScript.tagPill}`,
      `   Video    : videos/${item.slug}.${mp4Res.extension}`,
      `   Cover    : ${coverFolder}/${item.slug}-${coverSuffix}.png`,
      `   Subtitle : subtitles-srt/${item.slug}.srt`,
      `   Naskah VO: naskah-vo/${item.slug}-vo.txt`,
      `   QC Hook  : ${
        item.qcIssues.length === 0
          ? 'LOLOS'
          : `PERINGATAN (${item.qcIssues.map((q) => q.term).join(', ')})`
      }`,
      ''
    );
  }

  entries.push({ path: 'ringkasan-batch.txt', data: manifestLines.join('\n') });

  onProgress?.({ phase: 'zip', percent: 94, label: 'Mengemas paket batch .ZIP (MP4 + Cover + SRT + VO)…' });
  const zipBlob = await createZipBlob(entries, (pct) => {
    onProgress?.({
      phase: 'zip',
      percent: Math.round(94 + (pct / 100) * 6),
      label: `Mengemas file ZIP (${pct}%)…`,
    });
  });

  onProgress?.({ phase: 'done', percent: 100, label: 'Batch ZIP siap diunduh.' });
  return zipBlob;
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
