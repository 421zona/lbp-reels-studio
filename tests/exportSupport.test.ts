import test from 'node:test';
import assert from 'node:assert/strict';

import {
  detectExportSupport,
  pickWebmMime,
  WEBM_MIME_CANDIDATES,
} from '../src/export/exportSupport';

test('detectExportSupport: mp4 didukung hanya bila H.264 dan AAC sama-sama ada', async () => {
  const res = await detectExportSupport({
    isAvcSupported: async () => true,
    isAacSupported: async () => true,
    canRecordWebm: () => true,
  });
  assert.deepEqual(res, { mp4: true, webm: true });
});

test('detectExportSupport: tanpa H.264/AAC (Chromium uji) mp4 false dan webm cadangan true', async () => {
  const res = await detectExportSupport({
    isAvcSupported: async () => false,
    isAacSupported: async () => false,
    canRecordWebm: () => true,
  });
  assert.equal(res.mp4, false);
  assert.equal(res.webm, true);
});

test('detectExportSupport: H.264 ada tetapi AAC tidak ada tetap mp4 false (tidak ekspor bisu)', async () => {
  const res = await detectExportSupport({
    isAvcSupported: async () => true,
    isAacSupported: async () => false,
    canRecordWebm: () => true,
  });
  assert.equal(res.mp4, false);
  assert.equal(res.webm, true);
});

test('detectExportSupport: pengecekan yang melempar galat dianggap tidak didukung', async () => {
  const res = await detectExportSupport({
    isAvcSupported: async () => {
      throw new Error('boom');
    },
    isAacSupported: async () => true,
    canRecordWebm: () => {
      throw new Error('boom');
    },
  });
  assert.deepEqual(res, { mp4: false, webm: false });
});

test('pickWebmMime: daftar kandidat hanya WebM, tidak pernah mp4', () => {
  assert.ok(WEBM_MIME_CANDIDATES.length > 0);
  for (const m of WEBM_MIME_CANDIDATES) {
    assert.ok(m.startsWith('video/webm'), `kandidat harus webm: ${m}`);
  }
  assert.equal(
    pickWebmMime((m) => m === 'video/webm;codecs=vp8,opus'),
    'video/webm;codecs=vp8,opus'
  );
  assert.equal(
    pickWebmMime(() => false),
    'video/webm',
    'bila tidak ada yang dilaporkan didukung, tetap coba video/webm'
  );
});
