# Reels Studio

Editor video Reels 9:16 (React + Vite + TypeScript); semua proses jalan di browser.
Butuh Node.js 22.6+ (tes memakai `node --test` + loader `tsx` yang sudah ada di proyek).

## Install

    npm install
## Jalan (pengembang)

    npm run dev
Buka alamat yang dicetak (biasanya http://localhost:3000).

## Build

    npm run build
Hasil masuk folder `dist/`. Untuk mencoba hasil build: `npm run preview`.

## Tes

    npm test
31 tes di `tests/`: batas isian dan isi berkas unggahan, paket teks posting, pembuat ZIP, deteksi jenis perangkat, deteksi dukungan ekspor (H.264/AAC vs WebM) dan penyisip durasi WebM.

## Batas

- `.env` tidak ikut repo; jangan commit berkas berisi token.
- Hanya aplikasi front-end: tanpa backend, tanpa cron.
- Tes jalan di Node; bagian kanvas/DOM belum tercakup tes otomatis.
- Build produksi memakai Content-Security-Policy ketat (`vite.config.ts`), lihat `docs/csp-rancangan.md`.
