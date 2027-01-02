/**
 * Pemeriksaan dukungan unduhan video saat halaman dibuka (M2).
 *
 * Tujuan: peramban tanpa encoder H.264/AAC tahu lebih awal bahwa jalur MP4
 * tidak tersedia, dan pengguna diberi tahu sebelum menekan "Unduh MP4"
 * berikut jalur cadangan WebM yang memakai MediaRecorder.
 */
export interface ExportSupport {
  mp4: boolean;
  webm: boolean;
}

export interface ExportSupportProbe {
  isAvcSupported: () => Promise<boolean>;
  isAacSupported: () => Promise<boolean>;
  canRecordWebm: () => boolean;
}

export const AVC_CODEC_CANDIDATES = ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42001f'];

export const WEBM_MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

const AAC_CODEC = 'mp4a.40.2';
const AAC_SAMPLE_RATE = 48000;
const AAC_CHANNELS = 2;
const AAC_BITRATE = 128_000;

async function safely(fn: () => Promise<boolean>): Promise<boolean> {
  try {
    return await fn();
  } catch {
    return false;
  }
}

/**
 * mp4 hanya dianggap didukung bila encoder video H.264 DAN encoder audio AAC
 * sama-sama tersedia (jalur MP4 tidak boleh menghasilkan video bisu).
 */
export async function detectExportSupport(probe: ExportSupportProbe): Promise<ExportSupport> {
  const [avc, aac] = await Promise.all([
    safely(probe.isAvcSupported),
    safely(probe.isAacSupported),
  ]);
  let webm = false;
  try {
    webm = probe.canRecordWebm();
  } catch {
    webm = false;
  }
  return { mp4: avc && aac, webm };
}

export function pickWebmMime(isSupported: (mime: string) => boolean): string {
  for (const mime of WEBM_MIME_CANDIDATES) {
    try {
      if (isSupported(mime)) return mime;
    } catch {
      // lanjut ke kandidat berikutnya
    }
  }
  return 'video/webm';
}

async function supportsVideoCodec(
  codec: string,
  width: number,
  height: number
): Promise<boolean> {
  const accelModes: HardwareAcceleration[] = [
    'prefer-hardware',
    'no-preference',
    'prefer-software',
  ];
  for (const hardwareAcceleration of accelModes) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 6_000_000,
        framerate: 30,
        hardwareAcceleration,
        avc: { format: 'avc' },
      } as VideoEncoderConfig);
      if (support.supported) return true;
    } catch {
      // coba kombinasi berikutnya
    }
  }
  return false;
}

export function browserExportSupportProbe(): ExportSupportProbe {
  const hasVideoEncoder =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  const hasAudioEncoder = typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined';

  return {
    isAvcSupported: async () => {
      if (!hasVideoEncoder) return false;
      const dims: Array<[number, number]> = [
        [1080, 1920],
        [1920, 1080],
      ];
      for (const codec of AVC_CODEC_CANDIDATES) {
        for (const [w, h] of dims) {
          if (await supportsVideoCodec(codec, w, h)) return true;
        }
      }
      return false;
    },
    isAacSupported: async () => {
      if (!hasAudioEncoder) return false;
      const candidates: AudioEncoderConfig[] = [
        {
          codec: AAC_CODEC,
          sampleRate: AAC_SAMPLE_RATE,
          numberOfChannels: AAC_CHANNELS,
          bitrate: AAC_BITRATE,
          aac: { format: 'aac' },
        } as AudioEncoderConfig,
        {
          codec: AAC_CODEC,
          sampleRate: AAC_SAMPLE_RATE,
          numberOfChannels: AAC_CHANNELS,
          bitrate: AAC_BITRATE,
        },
      ];
      for (const cfg of candidates) {
        try {
          const support = await AudioEncoder.isConfigSupported(cfg);
          if (support.supported) return true;
        } catch {
          // coba kandidat berikutnya
        }
      }
      return false;
    },
    canRecordWebm: () => {
      if (typeof MediaRecorder === 'undefined') return false;
      if (
        typeof HTMLCanvasElement !== 'undefined' &&
        typeof HTMLCanvasElement.prototype.captureStream !== 'function'
      ) {
        return false;
      }
      if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        return false;
      }
      return WEBM_MIME_CANDIDATES.some((mime) => {
        try {
          return MediaRecorder.isTypeSupported(mime);
        } catch {
          return false;
        }
      });
    },
  };
}

export async function detectBrowserExportSupport(): Promise<ExportSupport> {
  if (typeof window === 'undefined') return { mp4: false, webm: false };
  return detectExportSupport(browserExportSupportProbe());
}
