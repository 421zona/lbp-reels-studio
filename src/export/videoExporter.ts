import { Muxer, StreamTarget } from 'mp4-muxer';
import { pickWebmMime } from './exportSupport';
import { patchWebmDuration } from './webmDuration';
import { createZipBlob, ZipEntryInput } from './zipBuilder';
import {
  encodeStereoWav,
  renderFullFoleyTrack,
  renderSharedMasterAudio,
} from '../audio/foleyEngine';
import { renderProductCoverCanvas, renderProductFrame } from '../canvas/productRenderer';
import { renderCoverOrThumbnailCanvas, renderStudioFrame } from '../canvas/reelsRenderer';
import { renderVerticalSafeCoverCanvas, VerticalCoverVariant } from '../canvas/verticalCovers';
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
  lang?: 'id' | 'en';
}

export interface Mp4ExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  engine: 'webcodecs' | 'mediarecorder';
  hasAudio: boolean;
  audioChunks?: number;
  audioBytes?: number;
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

/**
 * Dedicated error class for mandatory MP4 audio encoding failures.
 * Never swallowed into a silent mute fallback so the user always sees a clear UI error.
 */
class AudioExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AudioExportError';
  }
}

/**
 * ISO 14496-3 AudioSpecificConfig for AAC-LC (objectType=2), 48000Hz (freqIndex=3), Stereo (channelConfig=2):
 * Bits: 00010 (2) + 0011 (3) + 0010 (2) + 000 = 00010001 10010000 = [0x11, 0x90]
 */
const AAC_LC_48KHZ_STEREO_ASC = new Uint8Array([0x11, 0x90]);

const MANDATORY_AUDIO_CODEC = 'mp4a.40.2';
const MANDATORY_AUDIO_SAMPLE_RATE = 48000;
const MANDATORY_AUDIO_CHANNELS = 2;
const MANDATORY_AUDIO_BITRATE = 128_000;
const AAC_FRAME_SAMPLES = 1024;
const AAC_FRAME_DURATION_US = Math.round((AAC_FRAME_SAMPLES * 1_000_000) / MANDATORY_AUDIO_SAMPLE_RATE);

interface ResolvedAudioConfig {
  config: AudioEncoderConfig;
  channels: 2;
  sampleRate: 48000;
  bitrate: 128000;
}

/**
 * Mandatory 48kHz Stereo AAC-LC ('mp4a.40.2', 128kbps) configuration check.
 * Checks AudioEncoder.isConfigSupported() first and throws a clear AudioExportError
 * if unsupported so the studio NEVER silently exports a mute MP4.
 */
async function resolveMandatoryAudioConfig(): Promise<ResolvedAudioConfig> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    throw new AudioExportError(
      'Ekspor MP4 dibatalkan: browser ini tidak mendukung WebCodecs AudioEncoder (AAC 48kHz Stereo). Gunakan Chrome, Edge, atau Safari versi terbaru agar trek audio Foley terekspor lengkap.'
    );
  }

  // Prefer explicit raw AAC format ('aac') for MP4 container muxing, then plain config
  const candidates: AudioEncoderConfig[] = [
    {
      codec: MANDATORY_AUDIO_CODEC,
      sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
      numberOfChannels: MANDATORY_AUDIO_CHANNELS,
      bitrate: MANDATORY_AUDIO_BITRATE,
      aac: { format: 'aac' },
    } as AudioEncoderConfig,
    {
      codec: MANDATORY_AUDIO_CODEC,
      sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
      numberOfChannels: MANDATORY_AUDIO_CHANNELS,
      bitrate: MANDATORY_AUDIO_BITRATE,
    },
  ];

  for (const cfg of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported(cfg);
      if (support.supported && support.config) {
        return {
          config: {
            ...support.config,
            codec: MANDATORY_AUDIO_CODEC,
            sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
            numberOfChannels: MANDATORY_AUDIO_CHANNELS,
            bitrate: MANDATORY_AUDIO_BITRATE,
          },
          channels: MANDATORY_AUDIO_CHANNELS,
          sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
          bitrate: MANDATORY_AUDIO_BITRATE,
        };
      }
    } catch {
      // Try next strict 48kHz stereo candidate
    }
  }

  throw new AudioExportError(
    'Ekspor MP4 dibatalkan: AudioEncoder browser menolak konfigurasi wajib AAC 48kHz Stereo (mp4a.40.2 · 128kbps). Video tidak diekspor dalam kondisi bisu—gunakan Chrome/Edge desktop terbaru.'
  );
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
  renderOpts?: ExportRenderOptions,
  mediaRecorderOpts?: { forceWebm?: boolean }
): Promise<Mp4ExportResult> {
  const forceWebm = Boolean(mediaRecorderOpts?.forceWebm);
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

      // Duplicate mono Foley into 2-channel Stereo buffer for universal playback
      const buf = audioCtx.createBuffer(2, masterAudio.samples.length, audioCtx.sampleRate);
      buf.getChannelData(0).set(masterAudio.samples);
      buf.getChannelData(1).set(masterAudio.samples);

      const masterSrc = audioCtx.createBufferSource();
      masterSrc.buffer = buf;
      masterSrc.connect(dest);

      // Keep WebKit/Safari audio graph actively clocking via near-silent monitor tap
      const keepAliveGain = audioCtx.createGain();
      keepAliveGain.gain.value = 0.0001;
      masterSrc.connect(keepAliveGain);
      keepAliveGain.connect(audioCtx.destination);

      for (const at of dest.stream.getAudioTracks()) {
        tracks.push(at);
      }
      hasAudio = dest.stream.getAudioTracks().length > 0 && audioCtx.state === 'running';

      if (!hasAudio) {
        tracks.forEach((t) => t.stop());
        void audioCtx.close().catch(() => {});
        throw new AudioExportError(
          'Ekspor dibatalkan: AudioContext dalam keadaan suspended sehingga MediaRecorder akan merekam video bisu. Klik sekali di halaman lalu coba unduh ulang.'
        );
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
      const isTypeSupported = (mime: string): boolean =>
        typeof MediaRecorder.isTypeSupported === 'function'
          ? MediaRecorder.isTypeSupported(mime)
          : false;
      // Jalur cadangan WebM (M2) tidak pernah memilih MP4, walaupun peramban
      // melaporkan 'video/mp4' didukung tanpa codec H.264/AAC di dalamnya.
      const selectedMime = forceWebm
        ? pickWebmMime(isTypeSupported)
        : typeof MediaRecorder.isTypeSupported === 'function'
          ? mimeCandidates.find((m) => isTypeSupported(m)) || ''
          : '';
      const isMp4 = !forceWebm && (selectedMime.includes('mp4') || selectedMime === '');

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(
        combinedStream,
        selectedMime
          ? {
              mimeType: selectedMime,
              videoBitsPerSecond: ratio === '16:9' ? 6_500_000 : 5_000_000,
              audioBitsPerSecond: 128_000,
            }
          : { audioBitsPerSecond: 128_000 }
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

      // Start recorder and audio playback together at t = 0.00s
      recorder.start(250);
      masterSrc.start(audioCtx.currentTime);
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
        const rawBlob = await stoppedPromise;
        let blob = rawBlob;
        if (!isMp4) {
          // MediaRecorder WebM tidak menulis Duration; sisipkan agar durasi terbaca.
          try {
            const bytes = new Uint8Array(await rawBlob.arrayBuffer());
            const patched = patchWebmDuration(bytes, plan.totalDurationSec * 1000);
            if (patched !== bytes) {
              const copy = patched.slice();
              blob = new Blob([copy.buffer as ArrayBuffer], {
                type: rawBlob.type || 'video/webm',
              });
            }
          } catch {
            // biarkan berkas asli bila penyisipan gagal
          }
        }
        onProgress?.({ phase: 'done', percent: 100, label: 'Video siap diunduh.' });

        return {
          blob,
          extension: isMp4 ? 'mp4' : 'webm',
          engine: 'mediarecorder',
          hasAudio: true,
        };
      } finally {
        try {
          masterSrc.stop();
        } catch {
          // ignore
        }
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // ignore
        }
      }
    }
  } finally {
    tracks.forEach((t) => t.stop());
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
  }

  throw new AudioExportError(
    'Ekspor dibatalkan: Web Audio API tidak tersedia untuk melampirkan trek audio Foley.'
  );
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
  // Strictly validate mandatory 48kHz Stereo AAC before starting render (never export silent MP4)
  const audioResolved = await resolveMandatoryAudioConfig();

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
    audio: {
      codec: 'aac',
      numberOfChannels: MANDATORY_AUDIO_CHANNELS,
      sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
    },
    // Put moov atom at front for <=60s Reels so mobile/iPad/QuickTime/IG decode audio immediately
    fastStart: plan.totalDurationSec <= 60 ? 'in-memory' : false,
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;
  let audioChunkCount = 0;
  let audioBytesWritten = 0;
  let firstAudioChunkTs: number | null = null;
  let lastAudioTsUs = -1;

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

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => {
      try {
        if (firstAudioChunkTs === null) {
          firstAudioChunkTs = chunk.timestamp;
        }
        let normalizedTs = Math.max(0, Math.round(chunk.timestamp - firstAudioChunkTs));
        if (normalizedTs <= lastAudioTsUs) {
          normalizedTs = lastAudioTsUs + AAC_FRAME_DURATION_US;
        }
        lastAudioTsUs = normalizedTs;

        // CRITICAL FIX for Windows Media Foundation (14-byte HEAACWAVEINFO) & macOS/iOS CoreAudio (39-byte ESDS):
        // mp4-muxer wraps decoderConfig.description inside ESDS Tag 5 (DecoderSpecificInfo).
        // Passing >2-byte platform headers corrupts the MP4 esds atom and makes audio completely silent/unreadable!
        // For AAC-LC (mp4a.40.2) 48kHz Stereo, the ISO 14496-3 AudioSpecificConfig is ALWAYS exact 2 bytes [0x11, 0x90].
        let safeAsc: Uint8Array = AAC_LC_48KHZ_STEREO_ASC;
        const incomingDesc = meta?.decoderConfig?.description;
        if (incomingDesc) {
          let bytes: Uint8Array | null = null;
          if (incomingDesc instanceof ArrayBuffer && incomingDesc.byteLength === 2) {
            bytes = new Uint8Array(incomingDesc.slice(0));
          } else if (ArrayBuffer.isView(incomingDesc) && incomingDesc.byteLength === 2) {
            bytes = new Uint8Array(
              incomingDesc.buffer.slice(
                incomingDesc.byteOffset,
                incomingDesc.byteOffset + incomingDesc.byteLength
              )
            );
          }
          // Only accept incoming 2-byte ASC if it matches AAC-LC 48kHz Stereo (0x11, 0x90)
          if (bytes && bytes[0] === 0x11 && bytes[1] === 0x90) {
            safeAsc = bytes;
          }
        }

        const safeMeta: EncodedAudioChunkMetadata | undefined =
          audioChunkCount === 0
            ? {
                decoderConfig: {
                  codec: MANDATORY_AUDIO_CODEC,
                  sampleRate: MANDATORY_AUDIO_SAMPLE_RATE,
                  numberOfChannels: MANDATORY_AUDIO_CHANNELS,
                  description: safeAsc,
                },
              }
            : undefined;

        const rawBytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(rawBytes);

        // Strip accidental 7-byte or 9-byte ADTS header if platform encoder ignored aac.format='aac'
        const hasAdtsHeader =
          rawBytes.byteLength > 7 &&
          rawBytes[0] === 0xff &&
          (rawBytes[1] & 0xf6) === 0xf0;
        const adtsHeaderLen = hasAdtsHeader ? ((rawBytes[1] & 0x01) === 0 ? 9 : 7) : 0;
        const payload = hasAdtsHeader ? rawBytes.subarray(adtsHeaderLen) : rawBytes;

        const safeDurationUs =
          chunk.duration !== null &&
          chunk.duration !== undefined &&
          Number.isFinite(chunk.duration) &&
          chunk.duration > 0
            ? chunk.duration
            : AAC_FRAME_DURATION_US;

        muxer.addAudioChunkRaw(payload, chunk.type, normalizedTs, safeDurationUs, safeMeta);
        audioBytesWritten += payload.byteLength;
        audioChunkCount += 1;
      } catch (err) {
        encodeError =
          err instanceof Error
            ? new AudioExportError(`Gagal menulis chunk audio AAC ke MP4: ${err.message}`)
            : new AudioExportError(`Gagal menulis chunk audio AAC ke MP4: ${String(err)}`);
      }
    },
    error: (err) => {
      encodeError = new AudioExportError(
        `AudioEncoder AAC 48kHz Stereo gagal saat encoding: ${err instanceof Error ? err.message : String(err)}`
      );
    },
  });

  const canvas = document.createElement('canvas');
  canvas.width = cfgDim.width;
  canvas.height = cfgDim.height;
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat menginisialisasi Canvas 2D.');
  }

  const totalFrames = plan.totalFrames;
  const frameDurationUs = Math.round(1_000_000 / plan.fps);

  // Pre-render deterministic 48kHz master PCM BEFORE frame loop so audio & video are interleaved in mdat
  onProgress?.({
    phase: 'audio',
    percent: 2,
    label: 'Menyiapkan master audio Foley 48kHz Stereo (AAC 128kbps)…',
  });
  const sr = MANDATORY_AUDIO_SAMPLE_RATE;
  const masterAudio = await renderSharedMasterAudio(plan, sr);
  const masterSamples = masterAudio.samples;
  const totalSamples = masterSamples.length;
  const chunkFrames = AAC_FRAME_SAMPLES;
  let nextAudioSampleOffset = 0;

  const encodeAudioUpToSample = async (targetSample: number) => {
    const cappedTarget = Math.min(totalSamples, targetSample);
    while (nextAudioSampleOffset < cappedTarget) {
      checkAbort();
      if (encodeError) throw encodeError;
      if (audioEncoder.state !== 'configured') {
        throw new AudioExportError(
          'AudioEncoder AAC berhenti sebelum seluruh trek audio selesai di-encode.'
        );
      }

      const validFrames = Math.min(chunkFrames, totalSamples - nextAudioSampleOffset);
      // Zero-padded full 1024-sample stereo planar block [L0..L1023, R0..R1023]
      const planar = new Float32Array(chunkFrames * MANDATORY_AUDIO_CHANNELS);
      const slice = masterSamples.subarray(nextAudioSampleOffset, nextAudioSampleOffset + validFrames);
      planar.set(slice, 0); // Left channel
      planar.set(slice, chunkFrames); // Right channel (exact stereo duplication)

      const audioTimestampUs = Math.round((nextAudioSampleOffset * 1_000_000) / sr);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: sr,
        numberOfFrames: chunkFrames,
        numberOfChannels: MANDATORY_AUDIO_CHANNELS,
        timestamp: audioTimestampUs,
        data: planar,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      nextAudioSampleOffset += chunkFrames;

      if (audioEncoder.encodeQueueSize > 16) {
        while (audioEncoder.encodeQueueSize > 16) {
          checkAbort();
          if (encodeError) throw encodeError;
          await new Promise((r) => setTimeout(r, 4));
        }
      }
    }
  };

  try {
    videoEncoder.configure(videoConfig);
    try {
      audioEncoder.configure(audioResolved.config);
    } catch (cfgErr) {
      throw new AudioExportError(
        `Gagal mengonfigurasi AudioEncoder AAC 48kHz Stereo (mp4a.40.2): ${
          cfgErr instanceof Error ? cfgErr.message : String(cfgErr)
        }`
      );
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

      // Interleave 48kHz Stereo AAC audio chunks alongside video frames every ~0.5s
      if (frameIdx % 15 === 0) {
        const targetSample = Math.round(((frameIdx + 15) / plan.fps) * sr);
        await encodeAudioUpToSample(targetSample);
      }

      if (videoEncoder.encodeQueueSize > 6 || frameIdx % 12 === 0) {
        while (videoEncoder.encodeQueueSize > 6) {
          checkAbort();
          if (encodeError) throw encodeError;
          await new Promise((r) => setTimeout(r, 6));
        }
        const pct = Math.round(4 + (frameIdx / totalFrames) * 86);
        onProgress?.({
          phase: 'video',
          percent: pct,
          label: `Render frame ${frameIdx + 1}/${totalFrames} + Audio AAC 48kHz Stereo…`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    // Encode any remaining audio samples to the exact end of totalDurationSec
    onProgress?.({
      phase: 'audio',
      percent: 92,
      label: 'Menyelesaikan encoding audio Foley AAC 48kHz Stereo…',
    });
    await encodeAudioUpToSample(totalSamples);

    onProgress?.({ phase: 'mux', percent: 96, label: 'Flush Video & Audio AAC lalu finalisasi MP4…' });
    if (videoEncoder.state === 'configured') {
      await videoEncoder.flush();
    }
    if (videoEncoder.state !== 'closed') {
      videoEncoder.close();
    }

    // MANDATORY: flush audioEncoder completely BEFORE muxer.finalize()
    if (audioEncoder.state === 'configured') {
      await audioEncoder.flush();
    }
    if (audioEncoder.state !== 'closed') {
      audioEncoder.close();
    }

    if (encodeError) throw encodeError;

    if (audioChunkCount === 0 || audioBytesWritten === 0) {
      throw new AudioExportError(
        'Ekspor MP4 dibatalkan: AudioEncoder tidak menghasilkan paket audio AAC (0 chunk). Coba muat ulang halaman atau gunakan Chrome/Edge desktop.'
      );
    }

    muxer.finalize();
    const blob = streamStore.toBlob('video/mp4');
    onProgress?.({
      phase: 'done',
      percent: 100,
      label: `MP4 + Audio AAC 48kHz Stereo (${audioChunkCount} paket) siap diunduh.`,
    });

    return {
      blob,
      extension: 'mp4',
      engine: 'webcodecs',
      hasAudio: true,
      audioChunks: audioChunkCount,
      audioBytes: audioBytesWritten,
    };
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }

    if (signal?.aborted) {
      throw new Error('Render dibatalkan oleh pengguna.');
    }

    // NEVER silently export mute video or hide AudioEncoder failures
    if (err instanceof AudioExportError) {
      throw err;
    }

    // Automatic fallback to Safari/MediaRecorder only for non-audio WebCodecs video failures
    if (typeof MediaRecorder !== 'undefined') {
      return exportVideoViaMediaRecorder(script, plan, ratio, onProgress, signal, renderOpts);
    }

    throw err;
  }
}

/**
 * Jalur cadangan WebM (M2) untuk peramban tanpa encoder H.264/AAC.
 * Memakai MediaRecorder + kanvas + audio Foley, tanpa menyentuh jalur MP4.
 */
export async function exportVideoToWebm(
  script: StudioScript,
  plan: TimelinePlan,
  ratio: AspectRatioId,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  renderOpts?: ExportRenderOptions
): Promise<Mp4ExportResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  return exportVideoViaMediaRecorder(script, plan, ratio, onProgress, signal, renderOpts, {
    forceWebm: true,
  });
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
 * Exports 9:16 Vertical Safe-Zone Cover PNG (1080x1920):
 * - 'ig' -> cover_ig.png (center 1:1 safe-zone x=110..880, y=480..1360)
 * - 'yt_shorts' -> cover_yt_shorts.png (top-center safe-zone y=420..986, 180px right clean)
 */
export async function exportVerticalSafeCoverPng(
  variant: VerticalCoverVariant,
  script: StudioScript,
  renderOpts?: ExportRenderOptions
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const coverCanvas = renderVerticalSafeCoverCanvas(variant, script, {
    mode: renderOpts?.mode,
    productConfig: renderOpts?.productConfig,
    brandTheme: renderOpts?.brandTheme,
  });
  return new Promise<Blob>((resolve, reject) => {
    coverCanvas.toBlob((blob) => {
      if (!blob) reject(new Error(`Gagal menghasilkan file cover_${variant}.png.`));
      else resolve(blob);
    }, 'image/png');
  });
}

/**
 * Single-Video 1-Click Complete ZIP Bundle:
 * 1) Video (.mp4 / .webm)
 * 2) Cover Feed 4:5 (1080x1350 .png) or Thumbnail YouTube 16:9 (.png)
 * 3) cover_ig.png (9:16 IG Reels 1080x1920 safe-zone center 1:1)
 * 4) cover_yt_shorts.png (9:16 YouTube Shorts 1080x1920 safe-zone top-center)
 * 5) Auto-synced Subtitle (.srt)
 * 6) _sfx.wav (48kHz Stereo Foley WAV backup)
 * 7) _vo.txt (Pure VO script ending with "Cek caption atau deskripsi ya!")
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
        percent: Math.round(p.percent * 0.84),
        label: p.label,
      });
    },
    signal,
    renderOpts
  );

  onProgress?.({
    phase: 'mux',
    percent: 88,
    label: 'Membuat Cover 4:5, cover_ig.png, cover_yt_shorts.png, _sfx.wav & _vo.txt…',
  });

  const [coverPng, coverIgPng, coverYtPng] = await Promise.all([
    exportCoverOrThumbnailPng(script, plan, ratio, renderOpts),
    exportVerticalSafeCoverPng('ig', script, renderOpts),
    exportVerticalSafeCoverPng('yt_shorts', script, renderOpts),
  ]);

  const srtText =
    isProduct && renderOpts?.productConfig
      ? generateProductSyncedSrt(renderOpts.productConfig, plan)
      : generateSyncedSrt(script, plan);
  const activeLang = renderOpts?.lang ?? 'id';
  const voText =
    isProduct && renderOpts?.productConfig
      ? generateProductCleanVoText(renderOpts.productConfig, activeLang)
      : generateCleanVoText(script, activeLang);
  const sfxStereoWav = encodeStereoWav(renderFullFoleyTrack(plan, 48000), 48000);

  const entries: ZipEntryInput[] = [
    { path: `${slug}-${ratioTag}.${videoRes.extension}`, data: videoRes.blob },
    { path: `${slug}-${coverSuffix}.png`, data: coverPng },
    { path: 'cover_ig.png', data: coverIgPng },
    { path: 'cover_yt_shorts.png', data: coverYtPng },
    { path: `${slug}.srt`, data: srtText },
    { path: `${slug}_sfx.wav`, data: sfxStereoWav },
    { path: `${slug}_vo.txt`, data: voText },
  ];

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
  brandTheme?: ResolvedBrandTheme,
  lang: 'id' | 'en' = 'id'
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

    onProgress?.({
      phase: 'mux',
      percent: Math.round(basePct + spanPct * 0.94),
      label: `[${i + 1}/${items.length}] Membuat Cover 4:5, IG/YT 9:16, _sfx.wav, .SRT & _vo.txt…`,
    });

    const [coverPng, coverIgPng, coverYtPng] = await Promise.all([
      exportCoverOrThumbnailPng(styledScript, plan, ratio, renderOpts),
      exportVerticalSafeCoverPng('ig', styledScript, renderOpts),
      exportVerticalSafeCoverPng('yt_shorts', styledScript, renderOpts),
    ]);
    const srtText = generateSyncedSrt(styledScript, plan);
    const voText = generateCleanVoText(styledScript, lang);
    const sfxStereoWav = encodeStereoWav(renderFullFoleyTrack(plan, 48000), 48000);

    entries.push({ path: `${coverFolder}/${item.slug}-${coverSuffix}.png`, data: coverPng });
    entries.push({ path: `covers-9x16/${item.slug}-cover_ig.png`, data: coverIgPng });
    entries.push({ path: `covers-9x16/${item.slug}-cover_yt_shorts.png`, data: coverYtPng });
    entries.push({ path: `subtitles-srt/${item.slug}.srt`, data: srtText });
    entries.push({ path: `audio-sfx/${item.slug}_sfx.wav`, data: sfxStereoWav });
    entries.push({ path: `naskah-vo/${item.slug}_vo.txt`, data: voText });

    manifestLines.push(
      `#${String(item.index).padStart(2, '0')} | Durasi: ${plan.totalDurationSec.toFixed(1)}d | Tag: ${styledScript.tagPill}`,
      `   Video      : videos/${item.slug}.${mp4Res.extension}`,
      `   Cover 4:5  : ${coverFolder}/${item.slug}-${coverSuffix}.png`,
      `   Cover IG   : covers-9x16/${item.slug}-cover_ig.png`,
      `   Cover YT   : covers-9x16/${item.slug}-cover_yt_shorts.png`,
      `   Audio SFX  : audio-sfx/${item.slug}_sfx.wav (48kHz Stereo)`,
      `   Subtitle   : subtitles-srt/${item.slug}.srt`,
      `   Naskah VO  : naskah-vo/${item.slug}_vo.txt`,
      `   QC Hook    : ${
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
