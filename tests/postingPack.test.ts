import test from 'node:test';
import assert from 'node:assert/strict';

import { auditPostingPack, buildPostingPackDraft } from '../src/utils/postingPack';
import { DEFAULT_PRODUCT_CONFIG, StudioScript } from '../src/types/studio';

const script: StudioScript = {
  tagPill: 'TRIK AI',
  hook: '3 langkah bikin video tanpa ribet',
  konsep: 'Alur kerja singkat untuk pemula',
  blocks: [
    { id: 'b1', kind: 'step', rawLine: 'STEP: Buka editor', primary: 'Buka editor' },
    { id: 'b2', kind: 'angka', rawLine: 'ANGKA: 3', primary: '3' },
  ],
  cta: 'Simpan video ini',
};

test('buildPostingPackDraft mode education mengisi semua 6 bagian paket', () => {
  const draft = buildPostingPackDraft('education', script, DEFAULT_PRODUCT_CONFIG, 'id');
  assert.ok(draft.voScript.trim().length > 0);
  assert.ok(draft.igCaption.trim().length > 0);
  assert.ok(draft.ytTitle.trim().length > 0);
  assert.ok(draft.ytDescription.trim().length > 0);
  assert.equal(draft.ytTags.length, 4);
  assert.equal(draft.threadsBubbles.length, 3);
  for (const tag of draft.ytTags) assert.ok(tag.trim().length > 0);
});

test('buildPostingPackDraft mode product memakai nama produk dan bahasa Inggris bila diminta', () => {
  const draft = buildPostingPackDraft('product', script, DEFAULT_PRODUCT_CONFIG, 'en');
  const joined = [draft.voScript, draft.igCaption, draft.ytDescription].join(' ');
  assert.match(joined, new RegExp(DEFAULT_PRODUCT_CONFIG.productName.split(' ')[0], 'i'));
  assert.ok(draft.igCaption.length > 20);
});

test('auditPostingPack menandai judul YouTube lebih dari 55 karakter', () => {
  const draft = buildPostingPackDraft('education', script, DEFAULT_PRODUCT_CONFIG, 'id');
  const longDraft = { ...draft, ytTitle: 'x'.repeat(60) };
  const warnings = auditPostingPack('education', script, longDraft, 'id');
  assert.ok(warnings.some((w) => w.id === 'yt_title_too_long'));
});

test('auditPostingPack menandai angka Hook yang beda dengan blok ANGKA', () => {
  const mismatch: StudioScript = { ...script, hook: '5 langkah bikin video tanpa ribet' };
  const draft = buildPostingPackDraft('education', mismatch, DEFAULT_PRODUCT_CONFIG, 'id');
  const warnings = auditPostingPack('education', mismatch, draft, 'id');
  assert.ok(warnings.some((w) => w.id === 'hook_angka_mismatch'));
});

test('auditPostingPack bersih bila angka cocok dan judul pendek', () => {
  const draft = buildPostingPackDraft('education', script, DEFAULT_PRODUCT_CONFIG, 'id');
  const warnings = auditPostingPack('education', script, draft, 'id');
  assert.equal(warnings.filter((w) => w.id === 'hook_angka_mismatch').length, 0);
  assert.ok(draft.ytTitle.length <= 55, `judul ${draft.ytTitle.length} karakter`);
});
