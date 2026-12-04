import { StudioLang } from '../i18n/translations';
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
 * distinctly angled from the IG Reels headline, in the active language (ID or EN).
 */
function buildCuriosityYtTitle(
  primarySource: string,
  secondaryAngle: string,
  lang: StudioLang,
  metricValue?: string
): string {
  const cleanPrimary = cleanText(primarySource).replace(/[?!.]+$/, '');
  const cleanSecondary = cleanText(secondaryAngle).replace(/[?!.]+$/, '');
  const cleanMetric = metricValue ? cleanText(metricValue) : '';
  const isEn = lang === 'en';

  const candidates: string[] = [];

  if (cleanMetric && cleanMetric.length <= 12) {
    if (isEn) {
      candidates.push(`The ${cleanMetric} Shift Most People Still Miss`);
      candidates.push(`Get ${cleanMetric} Better Results With One Tweak`);
    } else {
      candidates.push(`Rahasia ${cleanMetric} Lebih Efektif Tanpa Ribet`);
      candidates.push(`Ubah Hasil ${cleanMetric} Cuma Pakai Pola Ini`);
    }
  }

  const coreWords = (cleanSecondary || cleanPrimary)
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 6)
    .join(' ');

  if (coreWords) {
    if (isEn) {
      candidates.push(`Why This Works: ${coreWords}`);
      candidates.push(`Try This Pattern: ${coreWords}`);
      candidates.push(`Stop Guessing: ${coreWords}`);
    } else {
      candidates.push(`Ternyata Ini Kuncinya: ${coreWords}`);
      candidates.push(`Coba Pola Ini: ${coreWords}`);
      candidates.push(`Jangan Asal! ${coreWords}`);
    }
  }

  candidates.push(
    isEn
      ? 'The Simple Pattern Most Creators Still Overlook'
      : 'Pola Sederhana yang Jarang Dipakai Orang'
  );

  for (const cand of candidates) {
    const normalized = cand.replace(/\s+/g, ' ').trim();
    if (
      normalized.length >= 34 &&
      normalized.length <= 55 &&
      normalized.toLowerCase() !== cleanPrimary.toLowerCase()
    ) {
      return normalized;
    }
  }

  const base =
    candidates[0] ||
    (isEn
      ? 'The Simple Pattern That Changes Results Fast'
      : 'Pola Praktis yang Langsung Mengubah Hasilmu');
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
 * Generates the complete 6-part "Paket Teks Siap Posting" / "Ready-to-Post Copy Pack"
 * in the active language (ID or EN) from either Education script or Product config.
 */
export function buildPostingPackDraft(
  mode: StudioMode,
  script: StudioScript,
  productConfig: ProductAffiliateConfig,
  lang: StudioLang = 'id'
): PostingPackDraft {
  const isEn = lang === 'en';

  if (mode === 'product') {
    const prodName =
      cleanText(productConfig.productName) || (isEn ? 'Everyday Essential Pick' : 'Produk Pilihan Harian');
    const cmp = parseProductValueCompare(productConfig.valueCompare);
    const promo =
      cleanText(productConfig.pricePromo) || (isEn ? 'Limited-time offer today' : 'Promo terbatas hari ini');
    const highlights = parseProductHighlights(productConfig.highlights);
    const mainHighlight =
      highlights[0] ||
      (isEn ? 'Practical and ready for everyday use' : 'Praktis langsung siap pakai setiap hari');
    const bonusHighlight =
      highlights[1] ||
      (isEn ? 'Consistent quality with better daily value' : 'Kualitas terjaga dan ramah di kantong');
    const rawCta = cleanText(productConfig.ctaLink);
    const cta =
      isEn && (!rawCta || /keranjang kuning|cek bio/i.test(rawCta))
        ? 'the link in bio or description'
        : rawCta || (isEn ? 'the link in bio' : 'Cek Keranjang Kuning');
    const rawCat = cleanText(productConfig.categoryTag);
    const cat =
      isEn && (!rawCat || /umkm|produk pilihan|rekomendasi produk/i.test(rawCat))
        ? 'product picks'
        : rawCat || (isEn ? 'product picks' : 'rekomendasi produk');

    const upgradeSentence = isEn
      ? cmp && cmp.oldVal && cmp.newVal
        ? `Now upgraded from ${cmp.oldVal} to ${cmp.newVal}`
        : cmp?.newVal
        ? `Comes with ${cmp.newVal} capacity`
        : mainHighlight
      : cmp && cmp.oldVal && cmp.newVal
      ? `Sekarang isinya naik dari ${cmp.oldVal} jadi ${cmp.newVal}`
      : cmp?.newVal
      ? `Hadir dengan kapasitas ${cmp.newVal}`
      : mainHighlight;

    if (isEn) {
      // 1. Pure VO Script (~40-45 words)
      const voRaw = [
        `Looking for ${prodName} that actually delivers real value?`,
        `${ensurePeriod(upgradeSentence)} With ${promo}, you immediately get ${mainHighlight.toLowerCase()}.`,
        `Simple to use every day without overthinking.`,
      ].join(' ');
      const voTrimmed = trimToMaxWords(voRaw, 37);
      const voScript = `${ensurePeriod(voTrimmed)} Check the caption or description below!`;

      // 2. IG Reels Caption
      const igCaption = [
        `Still hesitating to pick up ${prodName} because you are not sure it is worth the price?`,
        '',
        `Quick real-use example:`,
        `"Choose ${prodName} (${cmp?.newVal || promo}) for daily use and immediately get ${mainHighlight}."`,
        '',
        `Quick checklist before ordering:`,
        `Need: [daily routine / monthly stock] · Pack: [${cmp?.newVal || 'main size'}] · Active deal: [${promo}]`,
        '',
        `Save this post so you can find it later, then check ${cta}.`,
      ].join('\n');

      // 3. YouTube Shorts Title (<= 55 chars)
      const ytTitle = buildCuriosityYtTitle(
        prodName,
        `${prodName} ${cmp?.newVal || promo}`,
        'en',
        cmp?.newVal
      );

      // 4. YouTube Shorts Description
      const ytDescription = [
        `Ready-to-pick option: ${prodName} — ${upgradeSentence} (${promo}).`,
        `Quick decision pattern: [your main need] + [${mainHighlight}] + [${bonusHighlight}].`,
        `Link & promo details: ${cta}`,
        '',
        `Which one would you choose?`,
        `A) Grab it now while ${promo} is live`,
        `B) Save it first to compare later this week`,
      ].join('\n');

      // 5. 4 Standalone YouTube Shorts Tags (zero commas)
      const nameWords = prodName.split(/\s+/).slice(0, 2).join(' ');
      const ytTags: [string, string, string, string] = [
        sanitizeTag(nameWords, 'product review'),
        sanitizeTag(cat, 'product picks'),
        'smart daily deal',
        'honest product find',
      ];

      // 6. 3 Standalone Threads Bubbles
      const threadsBubbles: [string, string, string] = [
        `Still thinking twice about ${prodName}? Watch this quick breakdown before the current promo wraps up.`,
        `Real-world snapshot: ${prodName} (${upgradeSentence}, ${promo}).\n\nQuick checklist:\n[your main need] + [${mainHighlight}] + [${bonusHighlight}]`,
        `If you were choosing today, would you grab it while the deal is live or bookmark it for later? Drop your pick below.`,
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

    // ID — Product Mode
    const voRaw = [
      `Lagi cari ${prodName} yang benar-benar sepadan harganya?`,
      `${ensurePeriod(upgradeSentence)} Dengan ${promo}, kamu langsung dapat ${mainHighlight.toLowerCase()}.`,
      `Cocok buat dipakai rutin tanpa ribet.`,
    ].join(' ');
    const voTrimmed = trimToMaxWords(voRaw, 38);
    const voScript = `${ensurePeriod(voTrimmed)} Cek caption atau deskripsi ya!`;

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

    const ytTitle = buildCuriosityYtTitle(
      prodName,
      `${prodName} ${cmp?.newVal || promo}`,
      'id',
      cmp?.newVal
    );

    const ytDescription = [
      `Contoh paket siap pilih: ${prodName} — ${upgradeSentence} (${promo}).`,
      `Pola cek cepat: [kebutuhan utama] + [${mainHighlight}] + [${bonusHighlight}].`,
      `Link & info promo: ${cta}`,
      '',
      `Kalau kamu pilih yang mana?`,
      `A) Stok langsung mumpung ${promo}`,
      `B) Simpan dulu buat perbandingan minggu ini`,
    ].join('\n');

    const nameWords = prodName.split(/\s+/).slice(0, 2).join(' ');
    const ytTags: [string, string, string, string] = [
      sanitizeTag(nameWords, 'review produk'),
      sanitizeTag(cat, 'rekomendasi produk'),
      sanitizeTag('promo hemat harian', 'promo hemat'),
      sanitizeTag('racun belanja lokal', 'produk pilihan'),
    ];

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
    : isEn
    ? `Act as an [expert role], turn [your raw input] into [target output format] within [word or length limit].`
    : `Bertindaklah sebagai [peran ahli], ubah [materi kamu] menjadi [format hasil] dengan batas [panjang teks].`;
  const closingPunch = heningBlock ? cleanText(heningBlock.primary) : konsep;

  if (isEn) {
    // 1. Pure VO Script (~40-45 words)
    const voParts: string[] = [ensurePeriod(hook)];
    if (konsep) voParts.push(ensurePeriod(konsep));
    if (metricText) {
      voParts.push(ensurePeriod(`That unlocks ${metricText}`));
    } else if (goodExample && goodExample !== konsep) {
      voParts.push(
        ensurePeriod(
          `Simply shift your structure to ${goodExample.charAt(0).toLowerCase() + goodExample.slice(1)}`
        )
      );
    }
    if (closingPunch && closingPunch !== konsep && countWords(voParts.join(' ')) < 33) {
      voParts.push(ensurePeriod(closingPunch));
    }
    const coreVo = trimToMaxWords(voParts.join(' '), 38);
    const voScript = `${ensurePeriod(coreVo)} Check the caption or description below!`;

    // 2. IG Reels Caption
    const igCaption = [
      `${hook} You are not alone — most people run into the exact same result not because the AI is weak, but because the constraints are not locked in yet.`,
      '',
      `Ready-to-use example:`,
      `"${goodExample}"`,
      '',
      `Copy-paste template:`,
      promptPattern,
      '',
      `Save this post so you can reuse the framework whenever you need sharp output fast.`,
    ].join('\n');

    // 3. YouTube Shorts Title (<= 55 chars)
    const ytTitle = buildCuriosityYtTitle(
      hook,
      closingPunch || konsep,
      'en',
      angkaBlock?.primary
    );

    // 4. YouTube Shorts Description
    const ytDescription = [
      `Ready-to-use example: "${goodExample}"`,
      `Copy-paste pattern: ${promptPattern}`,
      '',
      `Which approach do you usually use?`,
      `A) Write one long open-ended prompt in a single chat`,
      `B) Lock the role, context, and output limit with the pattern above`,
    ].join('\n');

    // 5. 4 Standalone YouTube Shorts Tags (zero commas)
    const rawSeed = cleanText(script.tagPill).replace(/·.*$/, '').trim();
    const isIdTag = /studi kasus|pola prompting|belajar ai/i.test(rawSeed);
    const ytTags: [string, string, string, string] = [
      sanitizeTag(isIdTag ? 'ai case study' : rawSeed || 'ai case study', 'ai case study'),
      'prompt engineering tips',
      'chatgpt workflow',
      'daily productivity',
    ];

    // 6. 3 Standalone Threads Bubbles
    const threadsBubbles: [string, string, string] = [
      `${hook}\n\nMost people blame the AI right away, even though one tiny structural shift changes everything. Watch the short clip first to see how the pattern clicks.`,
      `Clean example you can apply today:\n"${goodExample}"\n\nCopy-paste template:\n${promptPattern}`,
      `Which piece do you skip most often when prompting: setting the role, clarifying audience context, or locking output length? Drop your answer below.`,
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

  // ID — Education Mode
  const voParts: string[] = [ensurePeriod(hook)];
  if (konsep) voParts.push(ensurePeriod(konsep));
  if (metricText) {
    voParts.push(ensurePeriod(`Hasilnya bisa ${metricText}`));
  } else if (goodExample && goodExample !== konsep) {
    voParts.push(
      ensurePeriod(`Cukup ubah polanya jadi ${goodExample.charAt(0).toLowerCase() + goodExample.slice(1)}`)
    );
  }
  if (closingPunch && closingPunch !== konsep && countWords(voParts.join(' ')) < 34) {
    voParts.push(ensurePeriod(closingPunch));
  }
  const coreVo = trimToMaxWords(voParts.join(' '), 39);
  const voScript = `${ensurePeriod(coreVo)} Cek caption atau deskripsi ya!`;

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

  const ytTitle = buildCuriosityYtTitle(
    hook,
    closingPunch || konsep,
    'id',
    angkaBlock?.primary
  );

  const ytDescription = [
    `Contoh kalimat jadi: "${goodExample}"`,
    `Pola siap pakai: ${promptPattern}`,
    '',
    `Kalau kamu biasa pakai cara yang mana?`,
    `A) Tulis instruksi panjang sekaligus dalam satu chat`,
    `B) Kunci peran, konteks, dan batas hasil pakai pola di atas`,
  ].join('\n');

  const tagSeed = cleanText(script.tagPill).replace(/·.*$/, '').trim();
  const ytTags: [string, string, string, string] = [
    sanitizeTag(tagSeed || 'belajar ai', 'belajar ai'),
    sanitizeTag('tips prompt ai', 'tips prompt ai'),
    sanitizeTag('cara pakai chatgpt', 'cara pakai ai'),
    sanitizeTag('produktivitas kerja', 'produktivitas'),
  ];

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
 * Lightweight Automatic Quality Audit ("Cek Kualitas Otomatis" / "Auto Quality Check"):
 * 1) Yellow warning if a number in Hook mismatches the number in the ANGKA: block.
 * 2) Yellow warning if YouTube Shorts Title exceeds 55 characters.
 */
export function auditPostingPack(
  mode: StudioMode,
  script: StudioScript,
  draft: PostingPackDraft,
  lang: StudioLang = 'id'
): PostingAuditWarning[] {
  const warnings: PostingAuditWarning[] = [];
  const isEn = lang === 'en';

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
            message: isEn
              ? `Number in Hook (${hookNums.join(', ')}) differs from the ANGKA: block (${angkaBlock.primary.trim()}). Match both numbers so viewers stay clear.`
              : `Angka di Hook (${hookNums.join(', ')}) berbeda dengan blok ANGKA: (${angkaBlock.primary.trim()}). Samakan angkanya agar penonton tidak bingung.`,
          });
        }
      }
    }
  }

  if (draft.ytTitle.trim().length > 55) {
    warnings.push({
      id: 'yt_title_too_long',
      message: isEn
        ? `YouTube Shorts title is currently ${draft.ytTitle.trim().length} characters (keep it at 55 max so it won't truncate on mobile).`
        : `Judul YouTube Shorts saat ini ${draft.ytTitle.trim().length} karakter (batas ideal maks 55 karakter agar tidak terpotong di layar HP).`,
    });
  }

  return warnings;
}
