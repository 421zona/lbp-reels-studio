# Rancangan CSP ketat — LBP Reels Studio (K1 butir 9)

Ditulis Hermes, 31 Des 2026, branch `uji`, commit dasar `ac27c5d`. **Tidak mengubah kode.**
Semua angka dihitung dengan alat pada commit ini; perintahnya ada di bagian "Cara menghitung".

## Halaman yang ada

Aplikasi ini satu halaman (SPA React + Vite), jadi yang dihitung satu berkas HTML:

| Halaman | `<script>` inline | blok `<style>` | atribut `style=` | skrip eksternal | CSS eksternal |
|---|---|---|---|---|---|
| `index.html` (sumber/dev) | 1 (1.150 karakter) | 0 | 0 | 2: `//gc.zgo.at/count.js`, `/src/main.tsx` | 1: Google Fonts |
| `dist/index.html` (hasil `npm run build`) | 1 (1.150 karakter, sama) | 0 | 0 | 2: `//gc.zgo.at/count.js`, `./assets/index-DaNtpwYw.js` | 1: `./assets/index-CSPDDQax.css` |

Catatan penting: `dist/index.html` sekarang memuat **2 tag meta CSP** — satu disuntik
`vite.config.ts` (plugin `inject-production-csp`) dan satu lagi meta lama dari `index.html`.
Peramban memakai **irisan** keduanya, jadi yang berlaku adalah aturan tersebar-sempit.

## Yang sekarang butuh kelonggaran

1. `script-src 'unsafe-inline'` — **hanya 1** hal: blok `<script>` di `index.html` baris 9-45
   (penyaring `Script error.` + pengaturan `window.goatcounter`). Tidak ada skrip inline lain.
2. `script-src 'unsafe-eval'` — **0 pemakaian**. `grep -c "eval(\|new Function("` pada
   `dist/assets/index-*.js`: 0 dan 0; pada `src/**/*.ts(x)`: 0. Di produksi pun `unsafe-eval`
   sudah tidak berfungsi karena meta suntikan Vite tidak mencantumkannya (irisan dua kebijakan).
3. `script-src blob:` — **0 pemakaian**: tidak ada `new Worker`, tidak ada impor modul dari Blob.
   `worker-src blob:` juga belum dipakai (tidak ada worker di `src/`).
4. `style-src 'unsafe-inline'` — **2 atribut `style`** dari React:
   - `src/components/AdvancedDrawer.tsx:522` → `style={{ backgroundColor: hex }}` (contoh warna).
   - `src/components/ReelsPreviewStage.tsx:367` → `style={{ width: `${pct}%` }}` (bilah kemajuan ekspor).
   Selain itu ada 4 penulisan CSS lewat CSSOM (`App.tsx:341-342`, `PostingPackPanel.tsx:32-33`:
   `.style.position`, `.style.opacity`) — CSSOM **tidak** terkena `style-src`, jadi tidak dihitung.

## Langkah menuju CSP ketat

1. Pindahkan blok `<script>` inline dari `index.html` ke berkas modul baru `src/boot.ts`,
   diimpor paling awal di `src/main.tsx` sebelum `initPrivacyAnalytics()`. Setelah itu
   `script-src 'unsafe-inline'` tidak diperlukan lagi di produksi.
   Alternatif tanpa memindah: pakai hash `'sha256-EYzoX0dGOLncfVXSDmavhteVWW6RzYG4Z9pSFPkFZWg='`
   (dihitung dari isi blok 1.150 karakter itu). Hash ini basi begitu satu spasi di blok berubah.
2. Jadikan satu sumber kebijakan: hapus meta CSP lama di `index.html` untuk produksi dan biarkan
   plugin Vite yang menyuntik. Untuk mode dev, Vite perlu `ws:`/`wss:` dan React Refresh
   menyuntik preamble inline — jadi di dev `'unsafe-inline'` boleh tetap ada, **tetapi hanya di
   dev**; produksi tanpa kelonggaran.
3. Ganti 2 atribut `style` React:
   - `AdvancedDrawer.tsx:522`: 4 preset merek × 3 warna swatch = 12 hex tetap
     (`src/types/studio.ts:206-230`) → kelas CSS (12 kelas `.swatch-…`), atau
     `ref.current.style.backgroundColor = hex` (CSSOM, diizinkan CSP).
   - `ReelsPreviewStage.tsx:367`: `ref.current.style.width = pct + '%'` atau
     `style.setProperty('--progress', pct + '%')`.
4. Buang `'unsafe-eval'` dari `index.html`, dan buang `blob:` dari `script-src` (dan
   `worker-src` bila tetap tanpa worker).
5. Sasaran kebijakan produksi (satu meta, disuntik lewat `vite.config.ts`):

   `default-src 'self'; script-src 'self' https://gc.zgo.at; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.goatcounter.com; media-src 'self' blob: data:; connect-src 'self' blob: data: https://*.goatcounter.com https://gc.zgo.at https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self'; object-src 'none'; base-uri 'self'`

6. Verifikasi setelah perubahan: `npm run build`, sajikan `dist/` lewat server lokal, buka di
   peramban dengan konsol terbuka; hitung pelanggaran CSP = 0 pada tiga keadaan: muat halaman,
   buka "Atur Lanjutan" (swatch warna), dan jalankan ekspor (bilah kemajuan). Lalu ulangi dengan
   `style-src` tanpa `'unsafe-inline'` untuk memastikan 0 pelanggaran.
7. Batas hosting: situs ini di-deploy lewat GitHub Pages (`.github/workflows/static.yml`), yang
   tidak bisa mengirim header sendiri. Karena itu `frame-ancestors` tidak berlaku (tidak sah di
   `<meta>`). Kalau nanti pindah ke Cloudflare Pages, `frame-ancestors 'none'` bisa dipasang
   lewat berkas `_headers`. Catat sebagai batas, bukan AMAN.

## Uji coba CSP ketat di peramban (31 Des 2026)

Disalin `dist/` ke folder kerja (bukan ke repo), kedua meta CSP diganti kebijakan sasaran
langkah 5 (dengan hash skrip inline), disajikan di `127.0.0.1:8899`, dibuka Chrome 390×844
lewat Playwright:

- Halaman tampil penuh: `#root` 14.533 karakter, tombol "Unduh MP4", "Paket .ZIP", "Atur Lanjutan" ada.
- 0 pelanggaran `style-src` (tidak ada atribut `style` di halaman awal) dan 0 pelanggaran `script-src`
  terkait skrip inline — hash `sha256-EYzoX…` diterima.
- 1 peringatan saja: `//gc.zgo.at/count.js` jadi `http://gc.zgo.at` karena halaman uji lewat http,
  sedangkan CSP hanya mengizinkan `https://gc.zgo.at`. Di situs asli (https) tidak terjadi.
- Setelah "Atur Lanjutan" dibuka: 0 elemen `[style]`, 0 pelanggaran baru (swatch warna ada di
  panel Kit Merek, belum dirender pada keadaan itu).
- `npm run build` ulang menghasilkan berkas bundel yang sama (`index-DaNtpwYw.js`, 982 ms),
  jadi angka di dokumen ini cocok dengan commit `ac27c5d`.
- Yang **belum** diuji di peramban: bilah kemajuan ekspor (`ReelsPreviewStage.tsx:367`) dan
  swatch di panel Kit Merek — keduanya baru muncul saat ekspor/panel dibuka. Itu dua-satunya
  atribut `style` yang tersisa, jadi uji ulang keduanya setelah langkah 3 dikerjakan.

## Cara menghitung (bisa diulang)

```
python3 - <<'EOF'
import re
for f in ['index.html','dist/index.html']:
    h=open(f).read()
    print(f, 'inline script', len(re.findall(r'<script(?![^>]*\ssrc=)[^>]*>', h)),
          'style blok', len(re.findall(r'<style', h)), 'atribut style', len(re.findall(r'\sstyle="', h)),
          'meta csp', len(re.findall(r'http-equiv="Content-Security-Policy"', h)))
EOF
grep -c "eval(\|new Function(" dist/assets/index-*.js
grep -rn 'style={{' src --include=*.tsx
```

Hasil 31 Des 2026 (commit `ac27c5d`, build ulang `npx vite build` 982 ms, berkas sama
`index-DaNtpwYw.js`): `index.html` 1/0/0/1 meta; `dist/index.html` 1/0/0/2 meta;
`eval`/`new Function` di bundel 0/0; `style={{` 2 berkas.
