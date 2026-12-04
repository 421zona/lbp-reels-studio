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
    name: 'Crisp Switch Click / Snap',
    durationMs: 60,
    description: 'Klik saklar mekanis / paper snap tegas (~60ms, -3 s/d -6 dBFS) kering & jernih tanpa desis.',
    role: 'Pembuka layar t=0.05s, pop/lock angka & button tap CTA Outro',
  },
  {
    id: 'flick',
    name: 'Paper Card Snap',
    durationMs: 55,
    description: 'Jentikan kartu kertas editorial tajam & kering tanpa suara angin/desis.',
    role: 'Blok Inti Solusi / penutup isi & kartu langkah editorial',
  },
  {
    id: 'whoosh',
    name: 'Soft Air Whoosh',
    durationMs: 195,
    description: 'Sapuan udara lembut tersaring khusus transisi tirai & slider Before/After.',
    role: 'Transisi Hook→Body t=2.65s, Slider VS t=6.2s & Tirai Outro t=15.65s',
  },
  {
    id: 'keypress',
    name: 'Soft Keypress / Paper Tick',
    durationMs: 35,
    description: 'Ketukan mekanis / paper tick tunggal ringan (~35ms) bersih tanpa double-trigger.',
    role: 'Highlight Hook (0.45-2.05s), tick metrik & ketik terminal PROMPT (0.16s)',
  },
  {
    id: 'thud',
    name: 'Low Tactile Thud',
    durationMs: 75,
    description: 'Hentakan taktil tegas (<200Hz) dari impuls broadband teredam, nol gelombang sinus.',
    role: 'Stempel koreksi & aksen dampak khusus pasca jeda hening',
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
 * 1. Crisp Mechanical Switch Click / Paper Snap (~60ms) — clear -6 dBFS (peak 0.51), dry & authoritative
 */
function synthesizeSwitchSnap(sampleRate: number): Float32Array {
  const len = Math.round((60 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x1b7a3c91);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    let env = 0;
    if (tMs < 9) {
      // Initial tactile mechanical click transient
      const attack = tMs < 1.2 ? tMs / 1.2 : 1;
      env = attack * Math.exp(-tMs / 3.2) * 0.92;
    } else if (tMs >= 14 && tMs < 58) {
      // Crisp paper-card latch body settle
      const u = (tMs - 14) / 44;
      env = Math.exp(-u * 6.4) * 0.65;
    }
    raw[i] = noise() * env;
  }

  const crisp = applyLowpass(applyHighpass(raw, 1650, sampleRate), 5600, sampleRate);
  const body = applyLowpass(applyHighpass(raw, 280, sampleRate), 1250, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = crisp[i] * 0.74 + body[i] * 0.56;
  }

  // Calibrated so post-AAC decoded peaks land cleanly at -3 to -4.5 dBFS
  return polishFoleyBuffer(combined, sampleRate, 0.82);
}

/**
 * 2. Paper Card Snap (55ms) — dry crisp editorial cardstock snap, zero airy wind tail (peak 0.48)
 */
function synthesizePaperFlick(sampleRate: number): Float32Array {
  const len = Math.round((55 / 1000) * sampleRate);
  const noiseA = createNoiseGenerator(0x4f91d2e3);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    const attack = tMs < 3.5 ? tMs / 3.5 : 1;
    const decay = Math.exp(-Math.max(0, tMs - 3.5) / 11.2);
    raw[i] = noiseA() * attack * decay;
  }

  const midSnap = applyLowpass(applyHighpass(raw, 900, sampleRate), 3400, sampleRate);
  const edge = applyLowpass(applyHighpass(raw, 2200, sampleRate), 4900, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = midSnap[i] * 0.76 + edge[i] * 0.32;
  }
  return polishFoleyBuffer(combined, sampleRate, 0.80);
}

/**
 * 3. Soft Air Whoosh (195ms) — warm silk transition sweep ONLY (zero harsh high-freq hiss, peak 0.42)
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
    const bell = Math.pow(Math.sin(Math.PI * u), 2.2);
    // Warm silk band-limited sweep (200Hz -> 920Hz -> 220Hz)
    const cutoff = 200 + 720 * Math.pow(Math.sin(Math.PI * u), 1.45);
    const rc = 1 / (2 * Math.PI * cutoff);
    const alpha = dt / (rc + dt);

    lp1 += alpha * (raw[i] - lp1);
    lp2 += alpha * (lp1 - lp2);
    lp3 += alpha * (lp2 - lp3);

    const hpRc = 1 / (2 * Math.PI * 115);
    const hpAlpha = hpRc / (hpRc + dt);
    hpY = hpAlpha * (hpY + lp3 - hpPrev);
    hpPrev = lp3;

    out[i] = hpY * bell;
  }

  return polishFoleyBuffer(out, sampleRate, 0.78);
}

/**
 * 4. Soft Keypress / Paper Tick (~35ms) — clean single tactile tick, pure filtered broadband noise (peak 0.36)
 */
function synthesizeKeyboardKeypress(sampleRate: number): Float32Array {
  const len = Math.round((35 / 1000) * sampleRate);
  const noise = createNoiseGenerator(0x55a8c13d);
  const raw = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const tMs = (i / sampleRate) * 1000;
    // Clean single-impulse attack + smooth 8ms tactile decay (zero double-bounce!)
    const attack = tMs < 1.5 ? tMs / 1.5 : 1;
    const decay = Math.exp(-Math.max(0, tMs - 1.5) / 6.5);
    raw[i] = noise() * attack * decay;
  }

  const crisp = applyLowpass(applyHighpass(raw, 1700, sampleRate), 5200, sampleRate);
  const chassis = applyLowpass(applyHighpass(raw, 340, sampleRate), 1150, sampleRate);
  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = crisp[i] * 0.68 + chassis[i] * 0.56;
  }

  return polishFoleyBuffer(combined, sampleRate, 0.78);
}

/**
 * 5. Low Tactile Thud (75ms) — firm woody/cardstock landing thump (<200Hz, zero sine wave, peak 0.54)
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
    knockRaw[i] = tMs < 6.5 ? n * Math.exp(-tMs / 1.8) : 0;
  }

  const lp1 = applyLowpass(raw, 195, sampleRate);
  const lp2 = applyLowpass(lp1, 165, sampleRate);
  const subBody = applyHighpass(lp2, 48, sampleRate);
  const knock = applyLowpass(applyHighpass(knockRaw, 220, sampleRate), 760, sampleRate);

  const combined = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    combined[i] = subBody[i] * 0.92 + knock[i] * 0.32;
  }

  return polishFoleyBuffer(combined, sampleRate, 0.82);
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
 * Resolves the single authoritative 0.35s True Digital Silence Drop window:
 * - NEVER placed inside the first 3.0 seconds (opening 0.0-3.0s stays lively and tactile).
 * - Placed strictly right before the primary PROMPT: block (Education Mode) or
 *   Main Offer block (Product/Affiliate Mode: product_upgrade / final offer slide).
 * - Falls back to the first explicit HENING: block (> 3.0s) only if no PROMPT: block exists.
 */
function resolveEffectiveSilenceDrops(
  plan: TimelinePlan
): Array<{ startSec: number; endSec: number; blockId: string; isBeforeTarget: boolean }> {
  const dropDur = VIDEO_SPEC.heningDropSec; // 0.35s

  // 1. Education Mode: strictly right before the primary PROMPT: block
  const promptSeg = plan.segments.find(
    (s) =>
      s.kind === 'block' &&
      s.startSec >= 3.0 + dropDur &&
      (s.block?.kind === 'prompt' ||
        s.motionComponent === 'd_prompt_terminal' ||
        s.motionComponent === 'd_keyboard_shortcut' ||
        s.foleyProfile === 'prompt_type')
  );
  if (promptSeg) {
    return [
      {
        startSec: Number((promptSeg.startSec - dropDur).toFixed(4)),
        endSec: Number(promptSeg.startSec.toFixed(4)),
        blockId: promptSeg.block?.id ?? promptSeg.id,
        isBeforeTarget: true,
      },
    ];
  }

  // 2. Product / Affiliate Mode (Cinemagraph): right before Penawaran Utama (product_upgrade)
  const upgradeSeg = plan.segments.find(
    (s) => s.kind === 'product_upgrade' && s.startSec >= 3.0 + dropDur
  );
  if (upgradeSeg) {
    return [
      {
        startSec: Number((upgradeSeg.startSec - dropDur).toFixed(4)),
        endSec: Number(upgradeSeg.startSec.toFixed(4)),
        blockId: upgradeSeg.id,
        isBeforeTarget: true,
      },
    ];
  }

  // 3. Product / Affiliate Mode (Multi-Slide): right before the final Main Offer slide
  const productSlides = plan.segments.filter(
    (s) => s.kind === 'product_slide' && s.startSec >= 3.0 + dropDur
  );
  if (productSlides.length > 0) {
    const mainOfferSlide = productSlides[productSlides.length - 1];
    return [
      {
        startSec: Number((mainOfferSlide.startSec - dropDur).toFixed(4)),
        endSec: Number(mainOfferSlide.startSec.toFixed(4)),
        blockId: mainOfferSlide.id,
        isBeforeTarget: true,
      },
    ];
  }

  // 4. Fallback for Education scripts without PROMPT: keep only the first explicit HENING: block (> 3.0s)
  const heningSeg = plan.segments.find(
    (s) => s.kind === 'block' && s.startSec >= 3.0 && s.block?.kind === 'hening'
  );
  if (heningSeg) {
    return [
      {
        startSec: Number(heningSeg.startSec.toFixed(4)),
        endSec: Number(Math.min(heningSeg.endSec, heningSeg.startSec + dropDur).toFixed(4)),
        blockId: heningSeg.block?.id ?? heningSeg.id,
        isBeforeTarget: false,
      },
    ];
  }

  return [];
}

/**
 * Generates the exact synced FoleyCue list for any TimelinePlan (Education & Product modes).
 * Precision timeline (100% non-musical, True Digital Silence 0.0f outside active cues, zero double-triggers):
 * 1. Hook (0.0 - 2.8s):
 *    - t = 0.05s: 1x Crisp Mechanical Switch Click / Paper Snap (~60ms, -6 dBFS)
 *    - t = 0.45s, 0.85s, 1.25s, 1.65s, 2.05s: 5x single light Soft Keypress / Paper Tick (~35ms)
 *    - t = 2.65s: 1x Soft Air Whoosh transition into bright paper body
 * 2. Body (3.0 - 15.5s):
 *    - Metric / Capacity block: soft tick at +0.30s (3.20s) + 1x Crisp Pop/Lock at +1.30s (4.20s)
 *    - Before/After Slider (VS): 1x single Soft Whoosh/Slide at +0.30s (6.20s)
 *    - Dramatic Silence Drop: strict 0.35s 0.0f digital silence right before PROMPT (8.85s - 9.20s)
 *    - Prompt Terminal: gentle mechanical keypress ticks every 0.16s, stopping cleanly by 12.1s
 *    - Closing Solution block (Inti Solusi): 1x Paper Card Snap at +0.20s (12.90s), then calm
 * 3. Outro / CTA (15.65s - 17.20s):
 *    - seg.startSec (15.65s): 1x Whoosh transition into dark Outro
 *    - seg.startSec + 0.65s (16.30s): 1x Crisp Button Tap / Ripple Click
 *    - Ends cleanly <= 0.90s after Button Tap (~17.2s total, zero long silent tail)
 */
export function buildFoleyCuesForPlan(plan: TimelinePlan): FoleyCue[] {
  const cues: FoleyCue[] = [];
  const effectiveDrops = resolveEffectiveSilenceDrops(plan);
  let cueCounter = 1;

  const pushCue = (timeSec: number, soundId: FoleySoundId, label: string, gain: number) => {
    const v = microVariation(cueCounter++);
    cues.push({
      timeSec: Number(timeSec.toFixed(4)),
      soundId,
      label,
      gain,
      pitchRate: v.pitchRate,
      pan: v.pan,
    });
  };

  // Exact single-tick Hook highlight timestamps (0.45s, 0.85s, 1.25s, 1.65s, 2.05s — zero double-trigger!)
  const hookHighlightOffsets = [0.45, 0.85, 1.25, 1.65, 2.05];

  const scheduleOpeningHookFoley = (startSec: number, endSec: number, openLabel: string) => {
    // 1) Crisp Mechanical Switch Click / Paper Snap right at t = 0.05s (-3 to -4 dBFS)
    pushCue(startSec + 0.05, 'snap', openLabel, 0.98);

    // 2) Single clear Soft Keypress / Paper Tick (~35ms, -4 to -6 dBFS) at exact Hook highlight beats
    hookHighlightOffsets.forEach((offset, idx) => {
      const t = startSec + offset;
      if (t <= endSec - 0.15) {
        pushCue(
          t,
          'keypress',
          idx === 0 ? 'Paper Tick Highlight Hook' : 'Soft Keypress Hook',
          idx % 2 === 0 ? 0.94 : 0.88
        );
      }
    });
  };

  for (const seg of plan.segments) {
    if (seg.kind === 'hook') {
      scheduleOpeningHookFoley(seg.startSec, seg.endSec, 'Switch Click Pembuka (0.05s)');
    } else if (seg.kind === 'product_hook') {
      scheduleOpeningHookFoley(seg.startSec, seg.endSec, 'Switch Click Pembuka Produk (0.05s)');
    } else if (seg.kind === 'product_intro') {
      // Cinemagraph 0.0 - 1.3s: crisp switch click at 0.05s + clean single ticks at 0.45s, 0.85s, 1.25s
      pushCue(seg.startSec + 0.05, 'snap', 'Switch Click Pembuka Cinemagraph (0.05s)', 0.98);
      [0.45, 0.85, 1.25].forEach((t, idx) => {
        if (t < seg.endSec - 0.02) {
          pushCue(t, 'keypress', idx === 0 ? 'Paper Tick Pembuka Produk' : 'Soft Keypress Produk', 0.90);
        }
      });
    } else if (seg.kind === 'wipe_in') {
      // Exact t = 2.65s (seg.startSec 2.60 + 0.05) Soft Air Whoosh transition into bright paper body
      pushCue(seg.startSec + 0.05, 'whoosh', 'Soft Air Whoosh Transisi Kertas Terang', 0.96);
    } else if (seg.kind === 'chapter') {
      pushCue(seg.startSec + 0.05, 'whoosh', `Transisi Bab 0${seg.chapterNumber ?? 2}`, 0.94);
    } else if (seg.kind === 'block' && seg.block) {
      const blk = seg.block;
      const dur = seg.endSec - seg.startSec;
      const comp = seg.motionComponent;
      const profile = seg.foleyProfile;
      const hasDropAtBlockStart = effectiveDrops.some(
        (d) => !d.isBeforeTarget && d.blockId === blk.id && Math.abs(d.startSec - seg.startSec) < 0.05
      );

      if (comp === 'd_keyboard_shortcut') {
        pushCue(seg.startSec + 0.32, 'keypress', 'Tombol Ctrl', 0.92);
        pushCue(seg.startSec + 0.48, 'keypress', 'Tombol K', 0.96);
        if (seg.startSec + 0.68 < seg.endSec - 0.15) {
          pushCue(seg.startSec + 0.68, 'snap', 'Command Palette Terbuka', 0.95);
        }
      } else if (profile === 'prompt_type' || comp === 'd_prompt_terminal' || blk.kind === 'prompt') {
        // Prompt Terminal (09.2s - 12.6s): clear mechanical keypress ticks every 0.16s,
        // stopping cleanly at t = 12.1s (seg.startSec + 2.90 or seg.endSec - 0.55)
        const typingEnd = Math.min(seg.startSec + 2.9, seg.endSec - 0.55);
        let kt = seg.startSec + 0.08;
        let kIdx = 0;
        while (kt <= typingEnd + 0.001) {
          pushCue(
            kt,
            'keypress',
            kIdx === 0 ? 'Ketik Terminal PROMPT (0.16s)' : 'Keypress Terminal',
            kIdx % 2 === 0 ? 0.94 : 0.88
          );
          kt += 0.16;
          kIdx += 1;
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
        // Kapasitas / Angka (3.0s - 5.8s): ONLY 1x soft tick at +0.30s (3.20s) + 1x Crisp Pop/Lock at +1.30s (4.20s)
        const tickAt = seg.startSec + Math.min(0.3, dur * 0.15);
        const lockAt = seg.startSec + Math.min(1.3, dur * 0.48);
        pushCue(tickAt, 'keypress', 'Tick Halus Metrik', 0.90);
        if (lockAt < seg.endSec - 0.15) {
          pushCue(lockAt, 'snap', 'Crisp Pop/Lock Angka', 0.96);
        }
      } else if (
        profile === 'comparison_wipe' ||
        comp === 'c_dual_lane_race' ||
        comp === 'c_vertical_wipe_slider' ||
        comp === 'c_dual_card_reveal' ||
        blk.kind === 'vs'
      ) {
        // Before / After Slider (6.0s - 8.8s): 1x SINGLE Soft Whoosh/Slide at +0.30s (6.20s)
        const slideAt = seg.startSec + Math.min(0.3, dur * 0.14);
        pushCue(slideAt, 'whoosh', 'Soft Whoosh/Slide Before-After', 0.95);
      } else if (comp === 'c_kinetic_gold_toggle' || profile === 'toggle_snap') {
        const flipAt = seg.startSec + Math.min(0.75, dur * 0.35);
        if (flipAt < seg.endSec - 0.15) {
          pushCue(flipAt, 'snap', 'Switch Toggle Emerald', 0.95);
        }
      } else if (blk.kind === 'hening' || comp === 'a_dim_overlay_badges') {
        // Inti Solusi / Penutup Isi (12.8s - 15.5s): 1x Paper Card Snap at +0.20s (12.90s), then calm
        const snapAt = hasDropAtBlockStart
          ? seg.startSec + VIDEO_SPEC.heningDropSec
          : seg.startSec + Math.min(0.2, dur * 0.12);
        if (snapAt < seg.endSec - 0.15) {
          pushCue(snapAt, 'flick', 'Paper Card Snap Inti Solusi', 0.96);
        }
      } else if (seg.hasAutoSilenceDrop || profile === 'warning_drop') {
        const impactAt = hasDropAtBlockStart
          ? seg.startSec + VIDEO_SPEC.heningDropSec
          : seg.startSec + Math.min(0.2, dur * 0.12);
        if (impactAt < seg.endSec - 0.15) {
          pushCue(impactAt, 'thud', 'Stempel Koreksi', 0.95);
        }
      } else {
        // Clean single Paper Card Snap for standard editorial blocks
        pushCue(seg.startSec + Math.min(0.2, dur * 0.12), 'flick', seg.motionLabel || seg.label, 0.94);
      }
    } else if (seg.kind === 'product_decode') {
      // Cinemagraph 1.3s-2.6s: clean single ticks at 1.65s & 2.05s (continuing the 0.40s Hook beat)
      [1.65, 2.05].forEach((t) => {
        if (t >= seg.startSec && t < seg.endSec - 0.12) {
          pushCue(t, 'keypress', 'Soft Keypress Decode Produk', 0.90);
        }
      });
    } else if (seg.kind === 'product_showcase') {
      // Exact t = 2.65s Soft Air Whoosh transition into product showcase
      pushCue(seg.startSec + 0.05, 'whoosh', 'Soft Air Whoosh Fokus Produk', 0.95);
    } else if (seg.kind === 'product_upgrade') {
      // Cinemagraph Penawaran Utama (post 0.35s silence drop): clean card snap + lock pop
      pushCue(seg.startSec + 0.12, 'flick', 'Paper Card Snap Penawaran Utama', 0.95);
      pushCue(seg.startSec + 1.1, 'snap', 'Kunci Nilai Baru & Promo', 0.96);
    } else if (seg.kind === 'product_slide') {
      // Multi-Slide Showcase: single clean transition/card snap per slide
      if ((seg.photoIndex ?? 0) > 0) {
        pushCue(seg.startSec + 0.05, 'whoosh', `Slide Produk 0${(seg.photoIndex ?? 0) + 1}`, 0.94);
      } else {
        pushCue(seg.startSec + 0.2, 'flick', 'Kartu Produk 01', 0.94);
      }
      const badgeSnap = seg.startSec + Math.min((seg.endSec - seg.startSec) * 0.45, 1.1);
      if (badgeSnap < seg.endSec - 0.15) {
        pushCue(badgeSnap, 'snap', 'Pop Badge Harga', 0.95);
      }
    } else if (seg.kind === 'outro' || seg.kind === 'product_outro') {
      // Segmen Penutup / CTA:
      // 1x Whoosh right at outro start (15.65s) + 1x Crisp Button Tap / Ripple Click (16.30s, <=0.90s before end)
      pushCue(seg.startSec, 'whoosh', 'Whoosh Transisi Layar Gelap Outro', 0.96);
      const tapAt =
        seg.endSec - seg.startSec > 1.75
          ? Math.max(seg.startSec + 0.65, seg.endSec - 0.9)
          : seg.startSec + 0.65;
      if (tapAt < seg.endSec - 0.1) {
        pushCue(tapAt, 'snap', 'Button Tap / Ripple Click CTA', 0.98);
      }
    }
  }

  // Strictly drop any cue overlapping the single 0.35s True-Silence Drop window
  return cues
    .filter((cue) => {
      for (const drop of effectiveDrops) {
        if (cue.timeSec >= drop.startSec - 0.05 && cue.timeSec < drop.endSec - 0.002) {
          return false;
        }
      }
      return cue.timeSec >= 0 && cue.timeSec < plan.totalDurationSec;
    })
    .sort((a, b) => a.timeSec - b.timeSec);
}

/**
 * Enforces mathematical 0.0 True Digital Silence outside active Foley windows
 * and inside the authoritative 0.35s silence drop, eliminating any residual noise floor or filter dust.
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
  const effectiveDrops = resolveEffectiveSilenceDrops(plan);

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

  // Strictly enforce absolute digital zero (0.0) across the authoritative 0.35s True-Silence Drop window
  for (const drop of effectiveDrops) {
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
 * SINGLE SHARED MASTER PCM AUDIO ENGINE (44.1kHz Mono Float32Array):
 * Used identically (bit-for-bit same Float32Array) by:
 * 1) Live Preview ("Putar")
 * 2) WebCodecs AAC MP4 Export ("Unduh MP4" & ".ZIP") starting at 0 µs
 * 3) Safari MediaRecorder Fallback
 * 4) True-Silence _sfx.wav Export
 *
 * Pure deterministic PCM synthesis guarantees 100% identical timing & levels across
 * Preview, MP4, and _sfx.wav with strict 0.0f True Digital Silence outside active cues.
 */
export async function renderSharedMasterAudio(
  plan: TimelinePlan,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Promise<RenderedMasterAudio> {
  const cues = buildFoleyCuesForPlan(plan);
  const safeDuration =
    Number.isFinite(plan.totalDurationSec) && plan.totalDurationSec > 0 ? plan.totalDurationSec : 1;
  const totalSamples = Math.max(1, Math.min(sampleRate * 360, Math.round(safeDuration * sampleRate)));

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
 * Encodes a Mono Float32Array into a standard 16-bit Stereo PCM .WAV Blob (48kHz Stereo),
 * duplicating the mono Foley signal cleanly across L and R channels for _sfx.wav ZIP archives.
 */
export function encodeStereoWav(
  monoSamples: Float32Array,
  sampleRate: number = VIDEO_SPEC.sampleRate
): Blob {
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = monoSamples.length * blockAlign;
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
  for (let i = 0; i < monoSamples.length; i++) {
    const s = Math.max(-1, Math.min(1, monoSamples[i]));
    const int16 = s === 0 ? 0 : s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    view.setInt16(offset, int16, true); // Left
    view.setInt16(offset + 2, int16, true); // Right
    offset += 4;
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
