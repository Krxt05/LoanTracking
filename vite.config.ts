import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Vite Plugin (Zero-dependency) สำหรับฝังรายการไฟล์ App Shell + Chunks ทั้งหมด
 * และเลขเวอร์ชัน Content Hash ลงใน dist/sw.js อัตโนมัติทุกครั้งที่สั่ง vite build
 */
function injectServiceWorkerManifest(): Plugin {
  let outDir = 'dist';

  function collectFiles(dir: string, baseDir: string, acc: string[] = []): string[] {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectFiles(fullPath, baseDir, acc);
      } else if (entry.isFile()) {
        const rel = '/' + path.relative(baseDir, fullPath).split(path.sep).join('/');
        if (rel === '/sw.js' || rel.endsWith('.map') || rel.endsWith('.DS_Store')) {
          continue;
        }
        acc.push(rel);
      }
    }
    return acc;
  }

  return {
    name: 'pocketbank-sw-manifest',
    apply: 'build',
    configResolved(resolved) {
      outDir = path.resolve(resolved.root, resolved.build.outDir);
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const files = collectFiles(outDir, outDir).sort();
      const hash = crypto.createHash('sha256');
      for (const rel of files) {
        hash.update(rel);
        hash.update(fs.readFileSync(path.join(outDir, rel.slice(1))));
      }
      const version = hash.digest('hex').slice(0, 12);

      const precacheList = Array.from(new Set(['/', ...files]));
      const swSource = fs.readFileSync(swPath, 'utf8');
      const injected = swSource
        .replace(
          /const RAW_VERSION = '__SW_VERSION__';/,
          `const RAW_VERSION = '${version}';`
        )
        .replace(
          /\/\* __PRECACHE_MANIFEST__ \*\/ \[[\s\S]*?\]/,
          JSON.stringify(precacheList, null, 2)
        );

      fs.writeFileSync(swPath, injected, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), injectServiceWorkerManifest()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    target: 'es2022',
    cssMinify: true,
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('/papaparse/')) {
              return 'vendor-csv';
            }
          }
          return undefined;
        },
      },
    },
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
  },
});
