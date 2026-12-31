import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_SCRIPT_EXTENSIONS,
  MAX_IMAGE_FILE_BYTES,
  MAX_SCRIPT_FILE_BYTES,
} from './inputLimits';

export type UploadErrorReason =
  | 'script-too-large'
  | 'script-extension'
  | 'script-binary'
  | 'script-json-invalid'
  | 'image-too-large'
  | 'image-not-image';

export interface UploadCheck {
  ok: boolean;
  reason?: UploadErrorReason;
  /** Nama berkas yang gagal, untuk ditampilkan di pesan. */
  file?: string;
}

function normalizeName(name: string): string {
  return (name || '').trim();
}

export function getScriptExtension(fileName: string): string {
  const clean = normalizeName(fileName).toLowerCase();
  const dot = clean.lastIndexOf('.');
  if (dot < 0) return '';
  return clean.slice(dot + 1);
}

/** Pemeriksaan awal berkas naskah: ekstensi dan ukuran. */
export function checkScriptFileMeta(file: { name: string; size: number }): UploadCheck {
  const ext = getScriptExtension(file.name);
  if (!(ALLOWED_SCRIPT_EXTENSIONS as readonly string[]).includes(ext)) {
    return { ok: false, reason: 'script-extension', file: file.name };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, reason: 'script-binary', file: file.name };
  }
  if (file.size > MAX_SCRIPT_FILE_BYTES) {
    return { ok: false, reason: 'script-too-large', file: file.name };
  }
  return { ok: true };
}

/**
 * Pemeriksaan isi berkas naskah: harus teks UTF-8 yang wajar (bukan biner),
 * dan bila .json harus JSON yang bisa diurai. Tidak memakai nama berkas
 * selain untuk mewajibkan JSON pada ekstensi .json.
 */
export function checkScriptFileContent(
  fileName: string,
  bytes: Uint8Array,
  decodedText?: string
): UploadCheck {
  if (bytes.length === 0) {
    return { ok: false, reason: 'script-binary', file: fileName };
  }

  // Byte NUL = bukan teks.
  const scan = Math.min(bytes.length, 8192);
  for (let i = 0; i < scan; i++) {
    if (bytes[i] === 0) {
      return { ok: false, reason: 'script-binary', file: fileName };
    }
  }

  let text = decodedText;
  if (text === undefined) {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return { ok: false, reason: 'script-binary', file: fileName };
    }
  }

  // Hitung karakter kendali selain tab/baris baru.
  let control = 0;
  const len = Math.min(text.length, 8192);
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) control++;
  }
  if (len > 0 && control / len > 0.02) {
    return { ok: false, reason: 'script-binary', file: fileName };
  }

  if (!text.trim()) {
    return { ok: false, reason: 'script-binary', file: fileName };
  }

  if (getScriptExtension(fileName) === 'json') {
    try {
      JSON.parse(text);
    } catch {
      return { ok: false, reason: 'script-json-invalid', file: fileName };
    }
  }

  return { ok: true };
}

/** Ukuran berkas gambar diperiksa sebelum isinya dibaca. */
export function checkImageFileMeta(file: { name: string; size: number }): UploadCheck {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, reason: 'image-not-image', file: file.name };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return { ok: false, reason: 'image-too-large', file: file.name };
  }
  return { ok: true };
}

/** Membaca jenis gambar dari tanda byte awal, bukan dari akhiran nama. */
export function sniffImageType(bytes: Uint8Array): (typeof ALLOWED_IMAGE_TYPES)[number] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

/** Pemeriksaan isi berkas gambar berdasarkan byte awal. */
export function checkImageFileContent(fileName: string, bytes: Uint8Array): UploadCheck {
  const kind = sniffImageType(bytes);
  if (!kind) {
    return { ok: false, reason: 'image-not-image', file: fileName };
  }
  return { ok: true };
}

/** Membaca maksimal 64 KB awal berkas untuk pemeriksaan isi. */
export async function readHeadBytes(file: Blob, limit = 64 * 1024): Promise<Uint8Array> {
  const slice = file.slice(0, Math.min(limit, file.size));
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

/** Pesan kesalahan bahasa Indonesia/Inggris per alasan. */
export function uploadErrorMessage(reason: UploadErrorReason, lang: 'id' | 'en', file?: string): string {
  const name = file ? ` (${file})` : '';
  const id: Record<UploadErrorReason, string> = {
    'script-too-large': `Berkas naskah terlalu besar${name}. Batas 512 KB.`,
    'script-extension': `Jenis berkas naskah tidak didukung${name}. Pakai .txt, .md, .json, atau .csv.`,
    'script-binary': `Isi berkas naskah bukan teks yang bisa dibaca${name}.`,
    'script-json-invalid': `Isi berkas bukan JSON yang sah${name}.`,
    'image-too-large': `Gambar terlalu besar${name}. Batas 5 MB per gambar.`,
    'image-not-image': `Isi berkas bukan gambar JPG, PNG, atau WebP yang sah${name}.`,
  };
  const en: Record<UploadErrorReason, string> = {
    'script-too-large': `Script file is too large${name}. Limit is 512 KB.`,
    'script-extension': `Unsupported script file type${name}. Use .txt, .md, .json, or .csv.`,
    'script-binary': `Script file content is not readable text${name}.`,
    'script-json-invalid': `File content is not valid JSON${name}.`,
    'image-too-large': `Image is too large${name}. Limit is 5 MB per image.`,
    'image-not-image': `File content is not a valid JPG, PNG, or WebP image${name}.`,
  };
  return lang === 'en' ? en[reason] : id[reason];
}
