import test from 'node:test';
import assert from 'node:assert/strict';

import { patchWebmDuration, readWebmDurationMs } from '../src/export/webmDuration';

// WebM mini: EBML header + Segment(unknown) + Info(TimecodeScale 1ms) + Cluster
function miniWebm(): Uint8Array {
  return new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x80, // EBML header, payload kosong
    0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, // Segment, unknown size
    0x15, 0x49, 0xa9, 0x66, 0x87, // Info, size 7
    0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40, // TimecodeScale = 1.000.000 ns
    0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, // Cluster, unknown size
    0xe7, 0x81, 0x00, // Timecode = 0
  ]);
}

test('readWebmDurationMs: berkas MediaRecorder tanpa Duration -> null', () => {
  assert.equal(readWebmDurationMs(miniWebm()), null);
});

test('patchWebmDuration: menyisipkan Duration ke Info dan dapat dibaca kembali', () => {
  const before = miniWebm();
  const after = patchWebmDuration(before, 17_000);
  assert.equal(after.length, before.length + 11, 'Info bertambah 11 byte (ID 2 + size 1 + float64 8)');
  const ms = readWebmDurationMs(after);
  assert.ok(ms !== null && Math.abs(ms - 17_000) < 1, `durasi harus 17000 ms, dapat ${ms}`);
  // Data setelah Info (Cluster) tidak berubah
  const tailBefore = before.subarray(before.length - 15);
  const tailAfter = after.subarray(after.length - 15);
  assert.deepEqual([...tailAfter], [...tailBefore]);
});

test('patchWebmDuration: durasi tidak sah atau berkas asing tidak diubah', () => {
  const before = miniWebm();
  assert.equal(patchWebmDuration(before, 0), before);
  assert.equal(patchWebmDuration(before, Number.NaN), before);
  const asing = new Uint8Array([1, 2, 3, 4, 5]);
  assert.equal(patchWebmDuration(asing, 5000), asing);
});
