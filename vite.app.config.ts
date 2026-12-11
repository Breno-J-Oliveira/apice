import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const r = (p: string) => resolve(__dirname, p);
const favicon = readFileSync(r('public/favicon.svg')).toString('base64');

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    react(),
    {
      name: 'apice-html-autonomo',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html
            .replace(/^\s*<link\b[^>]*(?:rel="(?:manifest|apple-touch-icon)"|fonts\.(?:googleapis|gstatic)\.com)[^>]*>\r?\n/gm, '')
            .replace('href="/favicon.svg"', `href="data:image/svg+xml;base64,${favicon}"`);
        },
      },
    },
    viteSingleFile(),
  ],
  resolve: {
    alias: {
      'lucide-react': r('src/shared/lib/icones.tsx'),
      '@features': r('src/features'),
      '@shared': r('src/shared'),
      '@core': r('src/core'),
      '@lib': r('src/shared/lib'),
    },
  },
  build: { outDir: 'app' },
});
