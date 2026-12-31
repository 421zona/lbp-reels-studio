/**
 * Batas panjang isian naskah dan batas berkas unggahan.
 * Dipakai bersama oleh atribut maxLength di formulir dan pemeriksaan di
 * validator (supaya paste, drag & drop, dan file tidak bisa melewati batas).
 */
export const INPUT_LIMITS = {
  tagPill: 36,
  hook: 200,
  konsep: 260,
  blockPrimary: 220,
  blockSecondary: 140,
  cta: 180,
  faqQuestion: 160,
  faqAnswer: 320,
  quickPaste: 20000,
  batchText: 60000,
  postingVo: 4000,
  postingCaption: 6000,
  postingYtTitle: 120,
  postingYtDesc: 6000,
  postingTag: 60,
  postingThread: 700,
  productName: 120,
  productValueCompare: 120,
  productPrice: 80,
  productHighlights: 600,
  productCta: 120,
  productCategory: 60,
} as const;

/** Ukuran maksimum berkas naskah yang boleh diunggah (512 KB). */
export const MAX_SCRIPT_FILE_BYTES = 512 * 1024;

/** Ukuran maksimum satu foto produk yang boleh diunggah (5 MB). */
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;

/** Ekstensi berkas naskah yang diterima. */
export const ALLOWED_SCRIPT_EXTENSIONS = ['txt', 'md', 'json', 'csv'] as const;

/** Jenis gambar yang diterima beserta tanda byte awalnya. */
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
