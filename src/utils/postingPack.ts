import {
  parseProductHighlights,
  parseProductValueCompare,
  ProductAffiliateConfig,
  StudioMode,
  StudioScript,
} from '../types/studio';

export interface PostingPackDraft {
  voScript: string;
  igCaption: string;
  ytTitle: string;
  ytDescription: string;
  ytTags: [string, string, string, string];
  threadsBubbles: [string, string, string];
}

export interface PostingAuditWarning {
  id: 'hook_angka_mismatch' | 'yt_title_too_long';
  message: string;
}

function cleanText(text: string): string {
  return (text || '')
    .replace(/^(?:vo|voice\s*over|narasi|hook|konsep|cta|outro|prompt|vs|angka|hening)\s*[:\-–—]\s*/i, '')
    .replace(/\[\d{1,2}:\d{2}(?:[.,]\d{1,3})?\]/g, '')
    .replace(/\(\d{1,2}:\d{2}(?:[.,]\d{1,3})?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensurePeriod(text: string): string {
  const s = text.trim();
  if (!s) return '';
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function trimToMaxWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ').replace(/[,:;–—-]+$/, '');
}

/**
 * Creates a curiosity-driven YouTube Shorts title strictly <= 55 characters (target 45-55 chars),
 * distinctly angled from the IG Reels headline.
 */
function buildCuriosityYtTitle(
  primarySource: string,
  secondaryAngle: string,
  metricValue?: string
): string {
  const cleanPrimary = cleanText(primarySource).replace(/[?!.]+$/, '');
  const cleanSecondary = cleanText(secondaryAngle).replace(/[?!.]+$/, '');
  const cleanMetric = metricValue ? cleanText(metricValue) : '';

  const candidates: string[] = [];

  if (cleanMetric && cleanMetric.length <= 12) {
    candidates.push(`Rahasia ${cleanMetric} Lebih Efektif Tanpa Ribet`);
    candidates.push(`Ubah Hasil ${cleanMetric} Cuma Pakai Pola Ini`);
  }

  // Extract strong core words from secondary angle or primary source
  const coreWords = (cleanSecondary || cleanPrimary)
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 6)
    .join(' ');

  if (coreWords) {
    candidates.push(`Ternyata Ini Kuncinya: ${coreWords}`);
    candidates.push(`Coba Pola Ini: ${coreWords}`);
    candidates.push(`Jangan Asal! ${coreWords}`);
  }

  candidates.push('Pola Sederhana yang Jarang Dipakai Orang');

  for (const cand of candidates) {
    const normalized = cand.replace(/\s+/g, ' ').trim();
    if (normalized.length >= 34 && normalized.length <= 55 && normalized.toLowerCase() !== cleanPrimary.toLowerCase()) {
      return normalized;
    }
  }

  // Safe truncation to 52 chars max at word boundary
  const base = candidates[0] || 'Pola Praktis yang Langsung Mengubah Hasilmu';
  if (base.length <= 55) return base;
  const sliced = base.slice(0, 52);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim();
}

function sanitizeTag(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[#,\n\r|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleaned) return fallback;
  return cleaned.length > 28 ? cleaned.slice(0, 28).trim() : cleaned;
}

/**
 * Extracts normalized numeric tokens (e.g. "96", "3.4", "90") from text for Auto-Audit comparison.
 */
function extractNumericTokens(text: string): string[] {
  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (!matches) return [];
  return matches.map((m) => m.replace(',', '.').replace(/\.0+$/, ''));
}

/**
 * Generates the complete 6-part "Paket Teks Siap Posting" from Education script or Product config.
 */
export function buildPostingPackDraft(
  mode: StudioMode,
  script: StudioScript,
  productConfig: ProductAffiliateConfig
): PostingPackDraft {
  if (mode === 'product') {
    const prodName = cleanText(productConfig.productName) || 'Produk Pilihan Harian';
    const cmp = parseProductValueCompare(productConfig.valueCompare);
    const promo = cleanText(productConfig.pricePromo) || 'Promo terbatas hari ini';
    const highlights = parseProductHighlights(productConfig.highlights);
    const mainHighlight = highlights[0] || 'Praktis langsung siap pakai setiap hari';
    const bonusHighlight = highlights[1] || 'Kualitas terjaga dan ramah di kantong';
    const cta = cleanText(productConfig.ctaLink) || 'Cek Keranjang Kuning';
    const cat = cleanText(productConfig.categoryTag) || 'rekomendasi produk';

    const upgradeSentence =
      cmp && cmp.oldVal && cmp.newVal
        ? `Sekarang isinya naik dari ${cmp.oldVal} jadi ${cmp.newVal}`
        : cmp?.newVal
        ? `Hadir dengan kapasitas ${cmp.newVal}`
        : mainHighlight;

    // 1. Naskah VO Murni (~40-45 kata)
    const voRaw = [
      `Lagi cari ${prodName} yang benar-benar sepadan harganya?`,
      `${ensurePeriod(upgradeSentence)} Dengan ${promo}, kamu langsung dapat ${mainHighlight.toLowerCase()}.`,
      `Cocok buat dipakai rutin tanpa ribet.`,
    ].join(' ');
    const voTrimmed = trimToMaxWords(voRaw, 38);
    const voScript = `${ensurePeriod(voTrimmed)} Cek caption atau deskripsi ya!`;

    // 2. Caption IG Reels
    const igCaption = [
      `Sering ragu beli ${prodName} karena takut kualitasnya biasa saja?`,
      '',
      `Contoh pemakaian cepat:`,
      `"Pilih ${prodName} (${cmp?.newVal || promo}) untuk kebutuhan harian, langsung dapat ${mainHighlight}."`,
      '',
      `Pola cek sebelum order:`,
      `Kebutuhan: [harian / stok bulanan] · Paket: [${cmp?.newVal || 'ukuran utama'}] · Promo aktif: [${promo}]`,
      '',
      `Simpan postingan ini biar tidak lupa saat butuh, lalu klik ${cta}.`,
    ].join('\n');

    // 3. Judul YT Shorts (45-55 chars, different from IG headline)
    const ytTitle = buildCuriosityYtTitle(
      prodName,
      `${prodName} ${cmp?.newVal || promo}`,
      cmp?.newVal
    );

    // 4. Deskripsi YT Shorts
    const ytDescription = [
      `Contoh paket siap pilih: ${prodName} — ${upgradeSentence} (${promo}).`,
      `Pola cek cepat: [kebutuhan utama] + [${mainHighlight}] + [${bonusHighlight}].`,
      `Link & info promo: ${cta}`,
      '',
      `Kalau kamu pilih yang mana?`,
      `A) Stok langsung mumpung ${promo}`,
      `B) Simpan dulu buat perbandingan minggu ini`,
    ].join('\n');

    // 5. 4 Standalone Tags (zero commas)
    const nameWords = prodName.split(/\s+/).slice(0, 2).join(' ');
    const ytTags: [string, string, string, string] = [
      sanitizeTag(nameWords, 'review produk'),
      sanitizeTag(cat, 'rekomendasi produk'),
      sanitizeTag('promo hemat harian', 'promo hemat'),
      sanitizeTag('racun belanja lokal', 'produk pilihan'),
    ];

    // 6. 3 Threads Bubbles
    const threadsBubbles: [string, string, string] = [
      `Masih mikir dua kali soal ${prodName}? Lihat bedanya di video singkat ini sebelum promo selesai.`,
      `Contoh nyatanya: ${prodName} (${upgradeSentence}, ${promo}).\n\nPola cek cepat:\n[kebutuhan kamu] + [${mainHighlight}] + [${bonusHighlight}]`,
      `Kalau di posisi kamu sekarang, lebih pilih langsung ambil saat promo atau tunggu gajian dulu? Balas singkat di bawah ya.`,
    ];

    return {
      voScript,
      igCaption,
      ytTitle,
      ytDescription,
      ytTags,
      threadsBubbles,
    };
  }

  // EDUCATION MODE
  const hook = cleanText(script.hook);
  const konsep = cleanText(script.konsep);
  const angkaBlock = script.blocks.find((b) => b.kind === 'angka');
  const vsBlock = script.blocks.find((b) => b.kind === 'vs');
  const promptBlock = script.blocks.find((b) => b.kind === 'prompt');
  const heningBlock = script.blocks.find((b) => b.kind === 'hening');
  const firstStep = script.blocks.find((b) => b.kind === 'step');

  const metricText = angkaBlock
    ? `${cleanText(angkaBlock.primary)} ${cleanText(angkaBlock.secondary || '').toLowerCase()}`.trim()
    : '';
  const goodExample = vsBlock?.secondary
    ? cleanText(vsBlock.secondary)
    : firstStep?.primary
    ? cleanText(firstStep.primary)
    : konsep;
  const promptPattern = promptBlock
    ? cleanText(promptBlock.primary)
    : `Bertindaklah sebagai [peran ahli], ubah [materi kamu] menjadi [format hasil] dengan batas [panjang teks].`;
  const closingPunch = heningBlock ? cleanText(heningBlock.primary) : konsep;

  // 1. Naskah VO Murni (~40-45 kata, bersih siap AI TTS)
  const voParts: string[] = [ensurePeriod(hook)];
  if (konsep) voParts.push(ensurePeriod(konsep));
  if (metricText) {
    voParts.push(ensurePeriod(`Hasilnya bisa ${metricText}`));
  } else if (goodExample && goodExample !== konsep) {
    voParts.push(ensurePeriod(`Cukup ubah polanya jadi ${goodExample.charAt(0).toLowerCase() + goodExample.slice(1)}`));
  }
  if (closingPunch && closingPunch !== konsep && countWords(voParts.join(' ')) < 34) {
    voParts.push(ensurePeriod(closingPunch));
  }
  const coreVo = trimToMaxWords(voParts.join(' '), 39);
  const voScript = `${ensurePeriod(coreVo)} Cek caption atau deskripsi ya!`;

  // 2. Caption IG Reels (Hook empatik + 1 contoh jadi + pola [...] + CTA simpan)
  const igCaption = [
    `${hook} Tenang, banyak orang mengalami hal yang sama bukan karena AI-nya lemah, tapi karena instruksinya belum dikunci.`,
    '',
    `Contoh kalimat jadi:`,
    `"${goodExample}"`,
    '',
    `Pola siap salin:`,
    promptPattern,
    '',
    `Simpan postingan ini supaya gampang dipakai ulang kapan saja saat butuh hasil cepat.`,
  ].join('\n');

  // 3. Judul YouTube Shorts (maks 45-55 kar, rasa ingin tahu, beda dari headline IG)
  const ytTitle = buildCuriosityYtTitle(
    hook,
    closingPunch || konsep,
    angkaBlock?.primary
  );

  // 4. Deskripsi YouTube Shorts (contoh jadi & pola di atas + pertanyaan A/B di bawah)
  const ytDescription = [
    `Contoh kalimat jadi: "${goodExample}"`,
    `Pola siap pakai: ${promptPattern}`,
    '',
    `Kalau kamu biasa pakai cara yang mana?`,
    `A) Tulis instruksi panjang sekaligus dalam satu chat`,
    `B) Kunci peran, konteks, dan batas hasil pakai pola di atas`,
  ].join('\n');

  // 5. 4 Kotak Tag YouTube Shorts terpisah (tanpa koma)
  const tagSeed = cleanText(script.tagPill).replace(/·.*$/, '').trim();
  const ytTags: [string, string, string, string] = [
    sanitizeTag(tagSeed || 'belajar ai', 'belajar ai'),
    sanitizeTag('tips prompt ai', 'tips prompt ai'),
    sanitizeTag('cara pakai chatgpt', 'cara pakai ai'),
    sanitizeTag('produktivitas kerja', 'produktivitas'),
  ];

  // 6. 3 Kotak Balon Utas Threads terpisah
  const threadsBubbles: [string, string, string] = [
    `${hook}\n\nBanyak yang langsung menyalahkan AI-nya, padahal kuncinya ada di satu ubahan kecil ini. Simak video lengkapnya dulu biar kebayang polanya.`,
    `Contoh jadi yang langsung rapi:\n"${goodExample}"\n\nPola siap salin:\n${promptPattern}`,
    `Menurut kamu, bagian mana yang paling sering terlewat saat nulis prompt: menentukan peran, konteks audiens, atau batas panjang jawaban? Tulis jawabanmu di bawah.`,
  ];

  return {
    voScript,
    igCaption,
    ytTitle,
    ytDescription,
    ytTags,
    threadsBubbles,
  };
}

/**
 * Lightweight Automatic Quality Audit ("Cek Kualitas Otomatis"):
 * 1) Yellow warning if a number in Hook mismatches the number in the ANGKA: block.
 * 2) Yellow warning if YouTube Shorts Title exceeds 55 characters.
 */
export function auditPostingPack(
  mode: StudioMode,
  script: StudioScript,
  draft: PostingPackDraft
): PostingAuditWarning[] {
  const warnings: PostingAuditWarning[] = [];

  if (mode === 'education') {
    const angkaBlock = script.blocks.find((b) => b.kind === 'angka');
    if (angkaBlock) {
      const hookNums = extractNumericTokens(script.hook);
      const angkaNums = extractNumericTokens(angkaBlock.primary);
      if (hookNums.length > 0 && angkaNums.length > 0) {
        const hasMatch = hookNums.some((hn) => angkaNums.includes(hn));
        if (!hasMatch) {
          warnings.push({
            id: 'hook_angka_mismatch',
            message: `Angka di Hook (${hookNums.join(', ')}) berbeda dengan blok ANGKA: (${angkaBlock.primary.trim()}). Samakan angkanya agar penonton tidak bingung.`,
          });
        }
      }
    }
  }

  if (draft.ytTitle.trim().length > 55) {
    warnings.push({
      id: 'yt_title_too_long',
      message: `Judul YouTube Shorts saat ini ${draft.ytTitle.trim().length} karakter (batas ideal maks 55 karakter agar tidak terpotong di layar HP).`,
    });
  }

  return warnings;
}
