import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command}) => {
  return {
    base: command === 'build' ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      {
        // Satu sumber kebijakan CSP untuk dev dan produksi (H3).
        // Produksi: tanpa 'unsafe-inline' dan tanpa 'unsafe-eval' (lihat docs/csp-rancangan.md).
        // Dev saja: 'unsafe-inline'/'unsafe-eval' + ws:/wss: karena preamble React Refresh dan HMR.
        name: 'inject-csp',
        transformIndexHtml() {
          const content =
            command === 'build'
              ? "default-src 'self'; script-src 'self' https://gc.zgo.at; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.goatcounter.com; media-src 'self' blob: data:; connect-src 'self' blob: data: https://*.goatcounter.com https://gc.zgo.at https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self'; object-src 'none'; base-uri 'self';"
              : "default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://gc.zgo.at https://*.goatcounter.com blob:; connect-src 'self' https://*.goatcounter.com https://gc.zgo.at https://fonts.googleapis.com https://fonts.gstatic.com blob: data: ws: wss:; img-src 'self' data: blob: https://*.goatcounter.com https://gc.zgo.at; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; media-src 'self' blob: data:; worker-src 'self' blob:;";
          return [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content,
              },
              injectTo: 'head-prepend',
            },
          ];
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      cors: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
