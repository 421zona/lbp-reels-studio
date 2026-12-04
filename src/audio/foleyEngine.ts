import { TimelinePlan, VIDEO_SPEC } from '../types/studio';

export type FoleySoundId = 'snap' | 'flick' | 'whoosh' | 'keypress' | 'thud';

export interface FoleySpec {
  id: FoleySoundId;
  name: string;
  durationMs: number;
  description: string;
  role: string;
}

export interface FoleyCue {
  timeSec: number;
  soundId: FoleySoundId;
  label: string;
  gain: number;
  /** Subtle deterministic broadband speed ratio (0.96..1.04) for organic tactile variety */
  pitchRate?: number;
  /** Subtle deterministic stereo pan (-0.12..+0.12) */
  pan?: number;
}

export interface RenderedMasterAudio {
  sampleRate: number;
  durationSec: number;
  samples: Float32Array;
  audioBuffer: AudioBuffer | null;
  cues: FoleyCue[];
  peakAmplitude: number;
}

export const FOLEY_SPECS: FoleySpec[] = [
  {
    id: 'snap',
    name: 'Two-Stage Switch Snap',
    durationMs: 32,
    description: 'Klik mekanis dua tahap kering & renyah (pre-click 8ms + latch 17ms) tanpa ekor desis.',
    role: 'Coret VS:, kunci angka, UI toggle & ripple tombol Outro',
  },
  {
    id: 'flick',
    name: 'Paper Flick',
    durationMs: 55,
    description: 'Jentikan kartu kertas editorial tajam & kering tanpa suara angin/desis.',
    role: 'Kemunculan kartu langkah, metrik & badge kertas -2°',
  },
  {
    id: 'whoosh',
    name: 'Swept Air Whoosh',
    durationMs: 195,
    description: 'Sapuan tirai halus tersaring khusus transisi tirai (bukan pada kartu isi).',
    role: 'Gold-Edge Curtain Wipe, Pembatas Bab & Tirai Outro',
  },
  {
    id: 'keypress',
    name: 'Keyboard Keypress',
    durationMs: 22,
    description: 'Ketukan tombol keyboard mekanis kering (2.2kHz–6.8kHz) singkat & ritmis.',
    role: 'Animasi ketik terminal pada blok PROMPT: & Shortcut',
  },
  {
    id: 'thud',
    name: 'Low Tactile Thud',
    durationMs: 75,
    description: 'Hentakan taktil tegas (<210Hz) dari impuls broadband teredam, nol gelombang sinus.',
    role: 'Pendaratan Body, Stempel -7° & klimaks pasca HENING: 0.35d',
  },
];

/** Deterministic xorshift32 PRNG for reproducible broadband noise without tonal periodicity */
function createNoiseGenerator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0xffffffff) * 2 - 1;
  };
}

function applyLowpass(input: Float32Array, cutoffHz: number, sampleRate: number): Float32Array {
  const out = new Float32Array(input.length);
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < input.length; i++) {
    y = y + alpha * (input[i] - y);
    out[i] = y;
  }
  return out;
}

function applyHighpass(input: Float32Array, cutoffHz: number, sampleRate: number): Float32Array {
  const out = new Float32Array(input.length);
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = rc / (rc + dt);
  let y = 0;
  let prevX = 0;
  for (let i = 0; i < input.length; i++) {
    y = alpha * (y + input[i] - prevX);
    prevX = input[i];
    out[i] = y;
  }
  return out;
}

/**
 * DC-removes, peak-normalizes to crisp phone-speaker loudness (-10..-12dB perceived, peak ~0.65..0.78),
 * and applies smooth Hann edge ramps so zero clicks or DC pops occur.
 */
function polishFoleyBuffer(buffer: Float32Array, sampleRate: number, targetPeak: number): Float32Array {
  const n = buffer.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += buffer[i];
  mean /= n || 1;

  const fadeSamples = Math.min(Math.floor(sampleRate * 0.0008), Math.floor(n / 8));
  let peak = 0;

  for (let i = 0; i < n; i++) {
    let env = 1;
    if (i < fadeSamples) {
      env = 0.5 * (1 - Math.cos((Math.PI * i) / fadeSamples));
    } else if (i >= n - fadeSamples) {
      const rem = n - 1 - i;
      env = 0.5 * (1 - Math.cos((Math.PI * rem) / fadeSamples));
    }
    const shaped = (buffer[i] - mean) * env;
    buffer[i] = shaped;
    const abs = Math.abs(shaped);
    if (abs > peak) peak = abs;
  }

  const scale = peak > 1e-6 ? targetPeak / peak : 0;
  for (let i = 0; i < n; i++) {
    const v = buffer[i] * scale;
    buffer[i] = Math.abs(v) < 1e-6 ? 0 : Math.max(-0.88, Math.min(0.88, v));
  }

  return buffer;
}

/**
 * 1. Two-Stage Switch Snap (32ms) — crisp dry mechanical double-click (peak 0.76)
 */
function synthesizeSwitchSnap(sampleRate: number): Float32Array {
  const len = Math.round((32 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x1b7a3c91);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    let env = 0;
    if (tMs < 7.5) {
      const u = tMs / 7.5;
      env = Math.pow(1 - u, 3.2) * 0.68;
    } else if (tMs >= 13 && tMs < 31) {
      const u = (tMs - 13) / 18;
      env = Math.exp(-u * 7.2);
    }
    raw[i] = noise() * env;
  }

  const crisp = applyLowpass(applyHighpass(raw, 1750, sampleRate), 5800, sampleRate);
  const punch = applyLowpass(applyHighpass(raw, 280, sampleRate), 1150, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = crisp[i] * 0.78 + punch[i] * 0.52;
  }

  return polishFoleyBuffer(combined, sampleRate, 0.76);
}

/**
 * 2. Paper Flick (55ms) — dry crisp cardstock snap, zero airy wind tail (peak 0.68)
 */
function synthesizePaperFlick(sampleRate: number): Float32Array {
  const len = Math.round((55 / 1000) * sampleRate);
  const noiseA = createNoiseGenerator(0x4f91d2e3);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    // Fast tactile edge snap (0..12ms) + crisp body settle (12..55ms)
    const attack = tMs < 4 ? tMs / 4 : 1;
    const decay = Math.exp(-Math.max(0, tMs - 4) / 11.5);
    raw[i] = noiseA() * attack * decay;
  }

  const midSnap = applyLowpass(applyHighpass(raw, 950, sampleRate), 3600, sampleRate);
  const edge = applyLowpass(applyHighpass(raw, 2400, sampleRate), 5200, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = midSnap[i] * 0.76 + edge[i] * 0.34;
  }
  return polishFoleyBuffer(combined, sampleRate, 0.68);
}

/**
 * 3. Swept Air Whoosh (195ms) — smooth low-mid silk curtain wipe ONLY (zero harsh high-freq hiss, peak 0.64)
 */
function synthesizeSweptAirWhoosh(sampleRate: number): Float32Array {
  const len = Math.round((195 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x7c3188a5);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) raw[i] = noise();

  const out = new Float32Array(len);
  let lp1 = 0;
  let lp2 = 0;
  let lp3 = 0;
  let hpY = 0;
  let hpPrev = 0;
  const dt = 1 / sampleRate;

  for (let i = 0; i < len; i++) {
    const u = i / (len - 1);
    // Tight bell envelope so edges are dead silent
    const bell = Math.pow(Math.sin(Math.PI * u), 2.1);
    // Warm controlled sweep (220Hz -> 980Hz -> 240Hz) — eliminates harsh white-noise hiss!
    const cutoff = 220 + 760 * Math.pow(Math.sin(Math.PI * u), 1.4);
    const rc = 1 / (2 * Math.PI * cutoff);
    const alpha = dt / (rc + dt);

    lp1 += alpha * (raw[i] - lp1);
    lp2 += alpha * (lp1 - lp2);
    lp3 += alpha * (lp2 - lp3);

    const hpRc = 1 / (2 * Math.PI * 110);
    const hpAlpha = hpRc / (hpRc + dt);
    hpY = hpAlpha * (hpY + lp3 - hpPrev);
    hpPrev = lp3;

    out[i] = hpY * bell;
  }

  return polishFoleyBuffer(out, sampleRate, 0.64);
}

/**
 * 4. Keyboard Keypress (22ms) — dry mechanical keycap strike, pure filtered broadband noise (peak 0.66)
 */
function synthesizeKeyboardKeypress(sampleRate: number): Float32Array {
  const len = Math.round((22 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x55a8c13d);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    const strike = tMs < 4.5 ? Math.exp(-tMs / 1.2) : 0;
    const bottom = tMs >= 5.5 ? Math.exp(-(tMs - 5.5) / 2.8) * 0.62 : 0;
    raw[i] = noise() * (strike + bottom);
  }

  const crisp = applyLowpass(applyHighpass(raw, 2000, sampleRate), 6200, sampleRate);
  const chassis = applyLowpass(applyHighpass(raw, 300, sampleRate), 1050, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = crisp[i] * 0.72 + chassis[i] * 0.54;
  }

  return polishFoleyBuffer(combined, sampleRate, 0.66);
}

/**
 * 5. Low Tactile Thud (75ms) — firm, punchy woody/cardstock landing thump (<210Hz, zero sine wave, peak 0.78)
 */
function synthesizeLowTactileThud(sampleRate: number): Float32Array {
  const len = Math.round((75 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x2d64f109);
  const raw = new Float32Array(len);
  const knockRaw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    const attack = tMs < 2.5 ? tMs / 2.5 : 1;
    const decay = Math.exp(-Math.max(0, tMs - 2.5) / 13.5);
    const n = noise();
    raw[i] = n * attack * decay;
    // Crisp 6ms tactile attack knock so thud translates clearly on small smartphone speakers!
    knockRaw[i] = tMs < 7 ? n * Math.exp(-tMs / 1.8) : 0;
  }

  const lp1 = applyLowpass(raw, 200, sampleRate);
  const lp2 = applyLowpass(lp1, 170, sampleRate);
  const subBody = applyHighpass(lp2, 48, sampleRate);
  const knock = applyLowpass(applyHighpass(knockRaw, 220, sampleRate), 780, sampleRate);

  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = subBody[i] * 0.92 + knock[i] * 0.34;
  }

  return polishFoleyBuffer(combined, sampleRate, 0.78);
}

const bufferCache = new Map<string, Float32Array>();

export function getFoleySamples(
  soundId: FoleySoundId,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Float32Array {
  const key = `${soundId}@${sampleRate}`;
  const cached = bufferCache.get(key);
  if (cached) return cached;

  let samples: Float32Array;
  switch (soundId) {
    case 'snap':
      samples = synthesizeSwitchSnap(sampleRate);
      break;
    case 'flick':
      samples = synthesizePaperFlick(sampleRate);
      break;
    case 'whoosh':
      samples = synthesizeSweptAirWhoosh(sampleRate);
      break;
    case 'keypress':
      samples = synthesizeKeyboardKeypress(sampleRate);
      break;
    case 'thud':
      samples = synthesizeLowTactileThud(sampleRate);
      break;
  }
  bufferCache.set(key, samples);
  return samples;
}

/** Deterministic organic micro-variation (+/-3.8% broadband speed, +/-0.12 subtle pan) */
function microVariation(seedIndex: number): { pitchRate: number; pan: number } {
  const h = Math.sin(seedIndex * 12.9898 + 78.233) * 43758.5453;
  const fracA = h - Math.floor(h);
  const h2 = Math.sin(seedIndex * 39.3468 + 11.135) * 24634.6345;
  const fracB = h2 - Math.floor(h2);
  return {
    pitchRate: Number((0.962 + fracA * 0.076).toFixed(4)),
    pan: Number((-0.12 + fracB * 0.24).toFixed(3)),
  };
}

/**
 * Generates the exact synced FoleyCue list for any TimelinePlan (15s to 300s).
 * Rules:
 * - Swept Air Whoosh (195ms) is STRICTLY reserved for curtain transitions (wipe_in, chapter, outro)
 *   so there is NEVER repeating wind/hiss during body cards!
 * - All gains are calibrated for crisp smartphone speaker presence (-10 dB to -12 dB, peak ~0.65..0.78).
 * - Strictly enforces 0.35s True-Silence Drop windows on HENING: & Auto-Sync warning blocks.
 */
export function buildFoleyCuesForPlan(plan: TimelinePlan): FoleyCue[] {
  const cues: FoleyCue[] = [];
  let cueCounter = 1;

  const pushCue = (timeSec: number, soundId: FoleySoundId, label: string, gain: number) => {
    const v = microVariation(cueCounter++);
    cues.push({
      timeSec,
      soundId,
      label,
      gain,
      pitchRate: v.pitchRate,
      pan: v.pan,
    });
  };

  for (const seg of plan.segments) {
    if (seg.kind === 'wipe_in') {
      pushCue(seg.startSec, 'whoosh', 'Gold-Edge Curtain Wipe', 0.92);
      pushCue(seg.endSec, 'thud', 'Tubuh Edukasi Mendarat', 0.94);
    } else if (seg.kind === 'chapter') {
      pushCue(seg.startSec, 'whoosh', `Pembatas Bab 0${seg.chapterNumber ?? 2}`, 0.9);
      pushCue(
        Math.min(seg.endSec - 0.1, seg.startSec + 0.32),
        'thud',
        `Kunci Bab 0${seg.chapterNumber ?? 2}`,
        0.92
      );
    } else if (seg.kind === 'block' && seg.block) {
      const blk = seg.block;
      const dur = seg.endSec - seg.startSec;
      const comp = seg.motionComponent;
      const profile = seg.foleyProfile;
      const hasDrop = Boolean(seg.hasAutoSilenceDrop || blk.kind === 'hening');

      if (hasDrop || profile === 'warning_drop') {
        // STRICT TRUE-SILENCE DROP (0.35s) -> Firm Low Tactile Thud (75ms) right on Stamp -7° / Red Strike impact!
        const impactAt = seg.startSec + VIDEO_SPEC.heningDropSec;
        if (impactAt < seg.endSec) {
          pushCue(impactAt, 'thud', 'Hentakan Klimaks / Stempel -7° (Pasca Hening 0.35d)', 1.0);
        }
        const followSnap = impactAt + 0.24;
        if (comp === 'a_wrong_strikethrough_stamp' && followSnap < seg.endSec - 0.15) {
          pushCue(followSnap, 'snap', 'Kunci Koreksi Pola', 0.9);
        }
      } else if (comp === 'd_keyboard_shortcut') {
        pushCue(seg.startSec + 0.04, 'flick', 'Shortcut Switcher Muncul', 0.88);
        pushCue(seg.startSec + 0.38, 'keypress', 'Tombol Ctrl', 0.94);
        pushCue(seg.startSec + 0.45, 'keypress', 'Tombol K', 0.98);
        if (seg.startSec + 0.58 < seg.endSec - 0.1) {
          pushCue(seg.startSec + 0.58, 'snap', 'Command Palette Terbuka', 0.96);
        }
      } else if (profile === 'prompt_type' || comp === 'd_prompt_terminal' || blk.kind === 'prompt') {
        pushCue(seg.startSec + 0.04, 'flick', 'Kartu Terminal PROMPT:', 0.9);
        // Clean, rhythmic, non-noisy mechanical key taps (6-9 crisp taps, zero continuous hiss)
        const typingSpan = Math.min(dur * 0.65, 2.2);
        const keyCount = Math.max(5, Math.min(9, Math.floor(blk.primary.length / 8)));
        for (let k = 0; k < keyCount; k++) {
          const kt = seg.startSec + 0.22 + (k / keyCount) * typingSpan;
          if (kt < seg.endSec - 0.16) {
            pushCue(
              kt,
              'keypress',
              k === 0 ? 'Ketik Terminal PROMPT:' : 'Keypress',
              k % 2 === 0 ? 0.92 : 0.78
            );
          }
        }
      } else if (comp === 'c_kinetic_gold_toggle' || profile === 'toggle_snap') {
        pushCue(seg.startSec + 0.04, 'flick', 'Saklar UI Toggle Muncul', 0.9);
        const flipAt = seg.startSec + 0.88;
        if (flipAt < seg.endSec - 0.1) {
          pushCue(flipAt, 'snap', 'Klik UI Toggle Switch Emerald', 1.0);
        }
      } else if (
        profile === 'comparison_wipe' ||
        comp === 'c_dual_lane_race' ||
        comp === 'c_vertical_wipe_slider' ||
        comp === 'c_dual_card_reveal' ||
        blk.kind === 'vs'
      ) {
        // Crisp dry Paper Flick on entry + authoritative Two-Stage Switch Snap on lock (NO repeating wind whoosh!)
        pushCue(seg.startSec + 0.05, 'flick', 'Kartu Perbandingan Muncul', 0.92);
        const lockAt =
          comp === 'c_dual_lane_race'
            ? seg.startSec + Math.min(dur * 0.66, 1.75)
            : seg.startSec + Math.min(dur * 0.42, 1.15);
        if (lockAt < seg.endSec - 0.1) {
          pushCue(lockAt, 'snap', 'Kunci Perbandingan / Finish LBP', 1.0);
        }
      } else if (
        profile === 'metric_pop' ||
        comp === 'a_hero_capacity_gauge' ||
        comp === 'b_timeblock_24h' ||
        comp === 'b_search_counter_flip' ||
        comp === 'b_ring_gauge_meter' ||
        comp === 'b_stepped_bar_chart' ||
        blk.kind === 'angka'
      ) {
        pushCue(seg.startSec + 0.05, 'flick', `Kartu Metrik ${comp ?? ''}`.trim(), 0.94);
        const snapAt = seg.startSec + Math.min(dur * 0.44, 1.05);
        if (snapAt < seg.endSec - 0.1) {
          pushCue(snapAt, 'snap', 'Kunci Angka / Meter Gauge', 0.98);
        }
        if (comp === 'a_hero_capacity_gauge') {
          pushCue(seg.startSec + 0.18, 'thud', 'Hentakan Hero Gauge 92px', 0.92);
        }
      } else {
        pushCue(seg.startSec + 0.04, 'flick', seg.motionLabel || seg.label, 0.94);
        if (comp === 'd_workspace_bento' || comp === 'd_card_fanout') {
          const midAt = seg.startSec + Math.min(dur * 0.5, 1.25);
          if (midAt < seg.endSec - 0.1) {
            pushCue(midAt, 'snap', 'Langkah Bento / Fan-Out Aktif', 0.92);
          }
        }
      }
    } else if (seg.kind === 'product_decode') {
      // Cinemagraph 1.3s-2.6s: Kinetic Text Decode / Scramble synced with Keyboard & Paper Flick Foley
      const keyCount = 6;
      const span = Math.max(0.4, (seg.endSec - seg.startSec) * 0.72);
      for (let k = 0; k < keyCount; k++) {
        const kt = seg.startSec + (k / keyCount) * span;
        pushCue(kt, 'keypress', k === 0 ? 'Kinetic Text Decode' : 'Decode Key', k % 2 === 0 ? 0.92 : 0.78);
      }
      pushCue(Math.max(seg.startSec + 0.1, seg.endSec - 0.18), 'flick', 'Kunci Judul Produk', 0.94);
    } else if (seg.kind === 'product_showcase') {
      pushCue(seg.startSec + 0.15, 'flick', 'Sorotan Foto Produk', 0.86);
    } else if (seg.kind === 'product_upgrade') {
      // Cinemagraph 6.0s-12.5s: Spec/Value Upgrade strike -> jumbo new value -> promo + 2 corner badges
      pushCue(seg.startSec + 0.05, 'flick', 'Blok Spec / Value Upgrade', 0.92);
      pushCue(seg.startSec + 0.55, 'thud', 'Coret Nilai Lama', 0.94);
      pushCue(seg.startSec + 1.1, 'snap', 'Nilai Baru Jumbo Terkunci', 1.0);
      if (seg.startSec + 2.1 < seg.endSec - 0.2) {
        pushCue(seg.startSec + 2.1, 'flick', 'Badge Bonus Sudut', 0.9);
      }
    } else if (seg.kind === 'product_slide') {
      // Multi-Slide Showcase: Gold-Edge Wipe between slides + tilted price badge flick
      if ((seg.photoIndex ?? 0) > 0) {
        pushCue(seg.startSec, 'whoosh', `Gold-Edge Wipe Slide 0${(seg.photoIndex ?? 0) + 1}`, 0.9);
      }
      pushCue(seg.startSec + 0.24, 'flick', `Kartu Foto Produk 0${(seg.photoIndex ?? 0) + 1}`, 0.92);
      const badgeSnap = seg.startSec + Math.min((seg.endSec - seg.startSec) * 0.45, 1.0);
      if (badgeSnap < seg.endSec - 0.15) {
        pushCue(badgeSnap, 'snap', 'Badge Harga Miring -2°', 0.95);
      }
    } else if (seg.kind === 'outro' || seg.kind === 'product_outro') {
      pushCue(seg.startSec, 'whoosh', 'Tirai Outro Naik', 0.92);
      pushCue(
        Math.min(seg.endSec - 0.2, seg.startSec + 0.42),
        'snap',
        'Ripple Tombol CTA',
        1.0
      );
    }
  }

  // Strictly drop any cue inside a 0.35s True-Silence Drop window
  return cues
    .filter((cue) => {
      for (const drop of plan.silenceDrops) {
        if (cue.timeSec >= drop.startSec && cue.timeSec < drop.endSec - 0.004) {
          return false;
        }
      }
      return cue.timeSec >= 0 && cue.timeSec < plan.totalDurationSec;
    })
    .sort((a, b) => a.timeSec - b.timeSec);
}

/**
 * Enforces mathematical 0.0 True Digital Silence outside active Foley windows
 * and inside every 0.35s silence drop, eliminating any residual noise floor or filter dust.
 */
function enforceTrueDigitalSilence(
  samples: Float32Array,
  plan: TimelinePlan,
  cues: FoleyCue[],
  windowStartSec: number,
  sampleRate: number
): number {
  const n = samples.length;
  const windowStartSample = Math.round(windowStartSec * sampleRate);
  const activeMask = new Uint8Array(n);

  // Mark strictly the active transient spans for each scheduled cue
  const marginSamples = Math.round(sampleRate * 0.004);
  for (const cue of cues) {
    const foley = getFoleySamples(cue.soundId, sampleRate);
    const rate = cue.pitchRate ?? 1.0;
    const len = Math.max(1, Math.ceil(foley.length / rate));
    const start = Math.round(cue.timeSec * sampleRate) - windowStartSample - marginSamples;
    const end = start + len + marginSamples * 2;
    if (end <= 0 || start >= n) continue;
    const lo = Math.max(0, start);
    const hi = Math.min(n, end);
    activeMask.fill(1, lo, hi);
  }

  let peak = 0;
  for (let i = 0; i < n; i++) {
    if (activeMask[i] === 0) {
      samples[i] = 0;
      continue;
    }
    const v = samples[i];
    if (Math.abs(v) < 1e-5) {
      samples[i] = 0;
    } else {
      const clamped = Math.max(-0.88, Math.min(0.88, v));
      samples[i] = clamped;
      const abs = Math.abs(clamped);
      if (abs > peak) peak = abs;
    }
  }

  // Strictly enforce absolute digital zero (0.0) across every 0.35s True-Silence Drop window
  for (const drop of plan.silenceDrops) {
    const zStart = Math.max(0, Math.round(drop.startSec * sampleRate) - windowStartSample);
    const zEnd = Math.min(n, Math.round(drop.endSec * sampleRate) - windowStartSample);
    for (let i = zStart; i < zEnd; i++) {
      samples[i] = 0;
    }
  }

  return peak;
}

/**
 * Pure deterministic PCM window renderer (used as SSR/Node fallback and exact reference).
 */
export function renderFoleyWindow(
  plan: TimelinePlan,
  cues: FoleyCue[],
  windowStartSec: number,
  windowFrames: number,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Float32Array {
  if (windowFrames <= 0) return new Float32Array(0);
  const out = new Float32Array(windowFrames); // Strictly zero-initialized (digital silence)
  const windowStartSample = Math.round(windowStartSec * sampleRate);
  const windowEndSample = windowStartSample + windowFrames;

  for (const cue of cues) {
    const cueStartSample = Math.round(cue.timeSec * sampleRate);
    const foley = getFoleySamples(cue.soundId, sampleRate);
    const rate = cue.pitchRate ?? 1.0;
    const resampledLen = Math.max(1, Math.floor(foley.length / rate));
    const cueEndSample = cueStartSample + resampledLen;

    if (cueEndSample <= windowStartSample || cueStartSample >= windowEndSample) {
      continue;
    }

    const overlapStart = Math.max(cueStartSample, windowStartSample);
    const overlapEnd = Math.min(cueEndSample, windowEndSample);

    for (let s = overlapStart; s < overlapEnd; s++) {
      const localOut = s - windowStartSample;
      const srcPos = (s - cueStartSample) * rate;
      const idx0 = Math.floor(srcPos);
      const frac = srcPos - idx0;
      const s0 = foley[idx0] ?? 0;
      const s1 = foley[Math.min(foley.length - 1, idx0 + 1)] ?? s0;
      const sampleVal = s0 + (s1 - s0) * frac;

      out[localOut] += sampleVal * cue.gain;
    }
  }

  enforceTrueDigitalSilence(out, plan, cues, windowStartSec, sampleRate);
  return out;
}

/**
 * SINGLE SHARED MASTER AUDIO ENGINE (OfflineAudioContext 44.1kHz):
 * Used identically by:
 * 1) Live Preview ("Putar")
 * 2) WebCodecs AAC MP4 Export ("Unduh MP4" & ".ZIP")
 * 3) Safari MediaRecorder Fallback
 * 4) True-Silence .WAV Export
 *
 * Guarantees 100% bit-for-bit identical tactile sound between Live Preview and MP4 output,
 * zero wind hiss, strict 0.0 digital silence bed, and firm -10..-12dB (peak ~0.65..0.78) clarity.
 */
export async function renderSharedMasterAudio(
  plan: TimelinePlan,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Promise<RenderedMasterAudio> {
  const cues = buildFoleyCuesForPlan(plan);
  const safeDuration = Number.isFinite(plan.totalDurationSec) && plan.totalDurationSec > 0 ? plan.totalDurationSec : 1;
  const totalSamples = Math.max(1, Math.min(sampleRate * 360, Math.round(safeDuration * sampleRate)));

  const OfflineCtx =
    typeof window !== 'undefined'
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;

  if (typeof OfflineCtx === 'function') {
    try {
      const offlineCtx = new OfflineCtx(1, totalSamples, sampleRate);
      const decodedMap = new Map<FoleySoundId, AudioBuffer>();

      for (const cue of cues) {
        let ab = decodedMap.get(cue.soundId);
        if (!ab) {
          const rawSamples = getFoleySamples(cue.soundId, sampleRate);
          ab = offlineCtx.createBuffer(1, rawSamples.length, sampleRate);
          ab.getChannelData(0).set(rawSamples);
          decodedMap.set(cue.soundId, ab);
        }

        const src = offlineCtx.createBufferSource();
        src.buffer = ab;
        src.playbackRate.value = Math.max(0.92, Math.min(1.08, cue.pitchRate ?? 1.0));

        const gainNode = offlineCtx.createGain();
        gainNode.gain.value = cue.gain;

        src.connect(gainNode);
        gainNode.connect(offlineCtx.destination);
        src.start(Math.max(0, cue.timeSec));
      }

      const renderedBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
        let settled = false;
        const finish = (buf: AudioBuffer | null | undefined) => {
          if (settled) return;
          settled = true;
          if (buf && typeof buf.getChannelData === 'function') {
            resolve(buf);
          } else {
            reject(new Error('OfflineAudioContext returned empty buffer'));
          }
        };

        offlineCtx.oncomplete = (ev) => finish(ev?.renderedBuffer);
        try {
          const maybePromise = offlineCtx.startRendering();
          if (maybePromise && typeof (maybePromise as Promise<AudioBuffer>).then === 'function') {
            (maybePromise as Promise<AudioBuffer>).then(finish).catch((err) => {
              if (!settled) {
                settled = true;
                reject(err);
              }
            });
          }
        } catch (err) {
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      });

      const channelData = renderedBuffer.getChannelData(0);
      const peakAmplitude = enforceTrueDigitalSilence(channelData, plan, cues, 0, sampleRate);

      return {
        sampleRate,
        durationSec: safeDuration,
        samples: channelData,
        audioBuffer: renderedBuffer,
        cues,
        peakAmplitude,
      };
    } catch {
      // Fallback below if OfflineAudioContext is unavailable or restricted in the current browser/iframe
    }
  }

  const samples = renderFoleyWindow(plan, cues, 0, totalSamples, sampleRate);
  let peakAmplitude = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peakAmplitude) peakAmplitude = a;
  }

  return {
    sampleRate,
    durationSec: safeDuration,
    samples,
    audioBuffer: null,
    cues,
    peakAmplitude,
  };
}

/**
 * Generates the complete True-Silence Mono PCM Float32Array synchronously (for fast .WAV & unit tests).
 */
export function renderFullFoleyTrack(
  plan: TimelinePlan,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Float32Array {
  const totalSamples = Math.round(plan.totalDurationSec * sampleRate);
  const cues = buildFoleyCuesForPlan(plan);
  return renderFoleyWindow(plan, cues, 0, totalSamples, sampleRate);
}

/**
 * Encodes a Mono Float32Array into a standard 16-bit PCM .WAV Blob (44.1kHz Mono).
 */
export function encodeMonoWav(
  samples: Float32Array,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const int16 = s === 0 ? 0 : s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Shared Live Audio Engine:
 * - Plays individual tactile Foley previews in the Advanced Drawer (`play()`).
 * - Plays the EXACT shared `OfflineAudioContext` master AudioBuffer during timeline Live Preview
 *   (`playMasterFrom()` / `stopMaster()` / `setMuted()`), guaranteeing 100% parity with MP4 export!
 */
class LiveFoleyPlayer {
  private ctx: AudioContext | null = null;
  private decodedCache = new Map<FoleySoundId, AudioBuffer>();
  private masterSource: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (typeof AudioCtx !== 'function') {
        throw new Error('AudioContext unavailable');
      }
      try {
        this.ctx = new AudioCtx({ sampleRate: VIDEO_SPEC.sampleRate });
      } catch {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    try {
      this.ensureContext();
    } catch {
      // Ignore if AudioContext is unavailable in restricted preview frames
    }
  }

  public stopMaster(): void {
    try {
      if (this.masterSource) {
        this.masterSource.onended = null;
        this.masterSource.stop();
        this.masterSource.disconnect();
        this.masterSource = null;
      }
    } catch {
      this.masterSource = null;
    }
  }

  public setMuted(muted: boolean): void {
    try {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
      }
    } catch {
      // ignore
    }
  }

  public playMasterFrom(master: RenderedMasterAudio, offsetSec: number, muted: boolean): void {
    this.stopMaster();
    if (!master || !master.samples || master.samples.length === 0) return;
    try {
      const ctx = this.ensureContext();
      const buf = ctx.createBuffer(1, master.samples.length, master.sampleRate);
      buf.getChannelData(0).set(master.samples);

      if (!this.masterGain) {
        this.masterGain = ctx.createGain();
        this.masterGain.connect(ctx.destination);
      }
      this.masterGain.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);

      const safeOffset = Math.max(0, Math.min(Math.max(0, buf.duration - 0.02), offsetSec));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = buf.duration;
      src.connect(this.masterGain);
      src.start(0, safeOffset);
      this.masterSource = src;
    } catch {
      // Ignore autoplay blocks prior to user gesture
    }
  }

  public play(soundId: FoleySoundId, gainValue = 1.0, pitchRate = 1.0): void {
    try {
      const ctx = this.ensureContext();
      let audioBuffer = this.decodedCache.get(soundId);
      if (!audioBuffer || audioBuffer.sampleRate !== ctx.sampleRate) {
        const samples = getFoleySamples(soundId, ctx.sampleRate);
        audioBuffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        audioBuffer.getChannelData(0).set(samples);
        this.decodedCache.set(soundId, audioBuffer);
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = Math.max(0.92, Math.min(1.08, pitchRate));

      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    } catch {
      // Ignore autoplay blocks prior to interaction
    }
  }
}

export const foleyPlayer = new LiveFoleyPlayer();
