import test from 'node:test';
import assert from 'node:assert/strict';

import { createZipBlob } from '../src/export/zipBuilder';
import { detectDeviceCategory, isIOSSafariDevice } from '../src/analytics/privacyAnalytics';

test('createZipBlob menghasilkan arsip ZIP dengan tanda tangan PK', async () => {
  const blob = await createZipBlob([
    { path: 'catatan.txt', data: 'halo dunia' },
    { path: 'data.bin', data: new Uint8Array([1, 2, 3, 4]) },
  ]);
  assert.ok(blob.size > 0);
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  assert.deepEqual([...head], [0x50, 0x4b, 0x03, 0x04]);
});

test('createZipBlob melaporkan kemajuan sampai 100 persen', async () => {
  const seen: number[] = [];
  await createZipBlob([{ path: 'satu.txt', data: 'a' }, { path: 'dua.txt', data: 'b' }], (p) => seen.push(p));
  assert.ok(seen.length > 0);
  assert.equal(seen[seen.length - 1], 100);
});

test('createZipBlob menerima daftar kosong tanpa gagal', async () => {
  const blob = await createZipBlob([]);
  assert.ok(blob.size >= 0);
});

test('detectDeviceCategory dan isIOSSafariDevice mengembalikan jenis perangkat yang sah', () => {
  const kind = detectDeviceCategory();
  assert.ok(['ios-safari', 'android-chrome', 'safari-desktop', 'desktop'].includes(kind));
  assert.equal(isIOSSafariDevice(), kind === 'ios-safari');
});
