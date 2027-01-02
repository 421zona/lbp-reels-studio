/**
 * MediaRecorder WebM tidak menulis elemen Duration di header (durasi N/A /
 * Infinity di pemutar dan ffprobe). Modul ini menyisipkan Duration ke dalam
 * elemen Segment > Info tanpa dependensi baru (M2).
 */
const ID_EBML = 0x1a45dfa3;
const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_DURATION = 0x4489;
const ID_TIMECODE_SCALE = 0x2ad7b1;

export interface EbmlElement {
  id: number;
  start: number;
  headerLen: number;
  size: number;
  unknownSize: boolean;
  payloadStart: number;
  end: number;
}

function readId(bytes: Uint8Array, pos: number): { id: number; len: number } | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  let len = 1;
  while (len <= 4 && (first & (0x80 >> (len - 1))) === 0) len++;
  if (len > 4 || pos + len > bytes.length) return null;
  let id = 0;
  for (let i = 0; i < len; i++) id = id * 256 + bytes[pos + i];
  return { id, len };
}

function readSize(
  bytes: Uint8Array,
  pos: number
): { size: number; len: number; unknown: boolean } | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  let len = 1;
  while (len <= 8 && (first & (0x80 >> (len - 1))) === 0) len++;
  if (len > 8 || pos + len > bytes.length) return null;
  let value = first & ((1 << (8 - len)) - 1);
  for (let i = 1; i < len; i++) value = value * 256 + bytes[pos + i];
  const maxUnknown = 2 ** (7 * len) - 1;
  return { size: value, len, unknown: value === maxUnknown };
}

export function readElement(bytes: Uint8Array, pos: number): EbmlElement | null {
  const id = readId(bytes, pos);
  if (!id) return null;
  const size = readSize(bytes, pos + id.len);
  if (!size) return null;
  const headerLen = id.len + size.len;
  const payloadStart = pos + headerLen;
  const end = size.unknown ? bytes.length : Math.min(bytes.length, payloadStart + size.size);
  return {
    id: id.id,
    start: pos,
    headerLen,
    size: size.size,
    unknownSize: size.unknown,
    payloadStart,
    end,
  };
}

function encodeId(id: number): Uint8Array {
  const bytes: number[] = [];
  let v = id;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return new Uint8Array(bytes);
}

function encodeSize(size: number): Uint8Array {
  let len = 1;
  while (len < 8 && size >= 2 ** (7 * len) - 1) len++;
  const out = new Uint8Array(len);
  let v = size;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  out[0] |= 0x80 >> (len - 1);
  return out;
}

function encodeDuration(ms: number): Uint8Array {
  const id = encodeId(ID_DURATION);
  const size = encodeSize(8);
  const out = new Uint8Array(id.length + size.length + 8);
  out.set(id, 0);
  out.set(size, id.length);
  const view = new DataView(out.buffer, id.length + size.length, 8);
  view.setFloat64(0, ms, false);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/**
 * Sisipkan Duration (ms) ke elemen Info. Bila Info tidak ditemukan, berkas
 * dikembalikan apa adanya (tidak merusak).
 */
export function patchWebmDuration(bytes: Uint8Array, durationMs: number): Uint8Array {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return bytes;
  const ebml = readElement(bytes, 0);
  if (!ebml || ebml.id !== ID_EBML) return bytes;
  const segment = readElement(bytes, ebml.end);
  if (!segment || segment.id !== ID_SEGMENT) return bytes;

  let pos = segment.payloadStart;
  while (pos < segment.end) {
    const el = readElement(bytes, pos);
    if (!el) break;
    if (el.id === ID_INFO) {
      // Kotak Info harus ditutup dengan panjang pasti agar Duration bisa masuk.
      if (el.end > bytes.length) return bytes;
      const oldPayload = bytes.subarray(el.payloadStart, el.end);
      const newPayload = concat(oldPayload, encodeDuration(durationMs));
      const newInfo = concat(
        encodeId(ID_INFO),
        encodeSize(newPayload.length),
        newPayload
      );
      return concat(bytes.subarray(0, el.start), newInfo, bytes.subarray(el.end));
    }
    if (el.unknownSize) break;
    pos = el.end;
  }
  return bytes;
}

/** Pembaca bantu untuk tes: ambil Duration (ms) dari Info, atau null. */
export function readWebmDurationMs(bytes: Uint8Array): number | null {
  const ebml = readElement(bytes, 0);
  if (!ebml || ebml.id !== ID_EBML) return null;
  const segment = readElement(bytes, ebml.end);
  if (!segment || segment.id !== ID_SEGMENT) return null;

  let scale = 1_000_000; // default TimecodeScale: 1 ms
  let pos = segment.payloadStart;
  while (pos < segment.end) {
    const el = readElement(bytes, pos);
    if (!el) break;
    if (el.id === ID_INFO) {
      let inner = el.payloadStart;
      while (inner < el.end) {
        const child = readElement(bytes, inner);
        if (!child) break;
        if (child.id === ID_TIMECODE_SCALE) {
          let v = 0;
          for (let i = child.payloadStart; i < child.end; i++) v = v * 256 + bytes[i];
          if (v > 0) scale = v;
        } else if (child.id === ID_DURATION) {
          if (child.end - child.payloadStart === 4) {
            const view = new DataView(bytes.buffer, bytes.byteOffset + child.payloadStart, 4);
            return (view.getFloat32(0, false) * scale) / 1_000_000;
          }
          if (child.end - child.payloadStart === 8) {
            const view = new DataView(bytes.buffer, bytes.byteOffset + child.payloadStart, 8);
            return (view.getFloat64(0, false) * scale) / 1_000_000;
          }
        }
        inner = child.end;
      }
      return null;
    }
    if (el.unknownSize) break;
    pos = el.end;
  }
  return null;
}
