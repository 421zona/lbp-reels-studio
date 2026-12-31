import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INPUT_LIMITS,
  MAX_IMAGE_FILE_BYTES,
  MAX_SCRIPT_FILE_BYTES,
} from '../src/utils/inputLimits';
import {
  checkImageFileContent,
  checkImageFileMeta,
  checkScriptFileContent,
  checkScriptFileMeta,
  getScriptExtension,
  sniffImageType,
  uploadErrorMessage,
} from '../src/utils/fileValidation';

const encode = (text: string) => new TextEncoder().encode(text);

test('checkScriptFileMeta menolak ekstensi yang tidak didukung', () => {
  const res = checkScriptFileMeta({ name: 'naskah.exe', size: 100 });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'script-extension');
});

test('checkScriptFileMeta menolak naskah lebih dari 512 KB', () => {
  const res = checkScriptFileMeta({ name: 'naskah.txt', size: MAX_SCRIPT_FILE_BYTES + 1 });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'script-too-large');
});

test('checkScriptFileMeta menerima naskah .md dalam batas', () => {
  const res = checkScriptFileMeta({ name: 'naskah.md', size: 2048 });
  assert.deepEqual(res, { ok: true });
});

test('checkScriptFileMeta menolak ukuran nol atau tidak masuk akal', () => {
  assert.equal(checkScriptFileMeta({ name: 'a.txt', size: 0 }).reason, 'script-binary');
  assert.equal(checkScriptFileMeta({ name: 'a.txt', size: NaN }).reason, 'script-binary');
});

test('getScriptExtension membaca akhiran tanpa peduli huruf besar', () => {
  assert.equal(getScriptExtension('Naskah.JSON'), 'json');
  assert.equal(getScriptExtension('tanpa-akhiran'), '');
});

test('checkScriptFileContent menolak isi biner (ada byte NUL)', () => {
  const bytes = new Uint8Array([0x41, 0x00, 0x42]);
  const res = checkScriptFileContent('naskah.txt', bytes);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'script-binary');
});

test('checkScriptFileContent menolak .json yang bukan JSON sah', () => {
  const res = checkScriptFileContent('naskah.json', encode('{"hook": '));
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'script-json-invalid');
});

test('checkScriptFileContent menerima .json yang sah', () => {
  const res = checkScriptFileContent('naskah.json', encode('{"hook":"Tiga langkah"}'));
  assert.deepEqual(res, { ok: true });
});

test('checkScriptFileContent menolak naskah kosong', () => {
  const res = checkScriptFileContent('naskah.txt', encode('   \n\t  '));
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'script-binary');
});

test('checkImageFileMeta menolak gambar lebih dari 5 MB', () => {
  const res = checkImageFileMeta({ name: 'foto.jpg', size: MAX_IMAGE_FILE_BYTES + 1 });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'image-too-large');
});

test('sniffImageType membaca tanda byte JPG, PNG, WebP, dan menolak teks', () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.equal(sniffImageType(jpg), 'image/jpeg');
  assert.equal(sniffImageType(png), 'image/png');
  assert.equal(sniffImageType(webp), 'image/webp');
  assert.equal(sniffImageType(encode('bukan gambar')), null);
});

test('checkImageFileContent menolak berkas .jpg yang isinya teks', () => {
  const res = checkImageFileContent('palsu.jpg', encode('ini cuma teks biasa'));
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'image-not-image');
});

test('uploadErrorMessage memakai bahasa sesuai pilihan dan menyebut nama berkas', () => {
  const id = uploadErrorMessage('script-too-large', 'id', 'naskah.txt');
  const en = uploadErrorMessage('script-too-large', 'en', 'naskah.txt');
  assert.match(id, /512 KB/);
  assert.match(id, /naskah\.txt/);
  assert.match(en, /too large/i);
});

test('INPUT_LIMITS berisi angka positif dan dipakai sebagai maxLength di formulir', async () => {
  for (const [key, value] of Object.entries(INPUT_LIMITS)) {
    assert.ok(Number.isInteger(value) && value > 0, `batas ${key} harus bilangan positif`);
  }
  const { readdirSync, readFileSync } = await import('node:fs');
  const files = ['src/App.tsx', ...readdirSync('src/components').map((f) => `src/components/${f}`)];
  let used = 0;
  for (const file of files) {
    if (!file.endsWith('.tsx')) continue;
    const text = readFileSync(file, 'utf8');
    used += (text.match(/maxLength=\{INPUT_LIMITS\./g) || []).length;
  }
  assert.ok(used >= 18, `maxLength dari INPUT_LIMITS hanya ${used} tempat`);
});
