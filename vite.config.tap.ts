import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = dirname(fileURLToPath(import.meta.url));
const tapRoot = resolve(rootDir, 'tap');
const outDir = resolve(rootDir, 'dist/tap');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/** Tạo file PNG hình vuông nền xanh dương #2563eb với chữ T trắng ở giữa. */
function renderTapIconPng(size: number): Buffer {
  const stride = 1 + size * 3;
  const raw = Buffer.alloc(stride * size);

  for (let py = 0; py < size; py++) {
    const rowStart = py * stride;
    raw[rowStart] = 0;
    const y = ((py + 0.5) * 64) / size;
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) * 64) / size;
      const inTopBar = x >= 15 && x <= 49 && y >= 16 && y <= 24;
      const inStem = x >= 28 && x <= 36 && y >= 16 && y <= 50;
      const offset = rowStart + 1 + px * 3;
      if (inTopBar || inStem) {
        raw[offset] = 255;
        raw[offset + 1] = 255;
        raw[offset + 2] = 255;
      } else {
        raw[offset] = 37;
        raw[offset + 1] = 99;
        raw[offset + 2] = 235;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function tapPngIconsPlugin(): Plugin {
  const sizes: Record<string, number> = {
    'icon-192.png': 192,
    'icon-512.png': 512,
    'apple-touch-icon.png': 180,
  };
  const cache = new Map<string, Buffer>();
  const getIcon = (name: string): Buffer | undefined => {
    const size = sizes[name];
    if (!size) return undefined;
    let buf = cache.get(name);
    if (!buf) {
      buf = renderTapIconPng(size);
      cache.set(name, buf);
    }
    return buf;
  };

  return {
    name: 'tap-png-icons',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
        const buf = getIcon(cleanUrl);
        if (!buf) return next();
        res.setHeader('Content-Type', 'image/png');
        res.end(buf);
      });
    },
    generateBundle() {
      for (const name of Object.keys(sizes)) {
        const buf = getIcon(name);
        if (buf) {
          this.emitFile({ type: 'asset', fileName: name, source: buf });
        }
      }
    },
  };
}

export default defineConfig({
  root: tapRoot,
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  build: {
    outDir,
    emptyOutDir: false,
  },
  plugins: [
    react(),
    tailwindcss(),
    tapPngIconsPlugin(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Sổ Tập',
        short_name: 'Sổ Tập',
        description: 'App ghi buổi tập gym cá nhân, chạy không cần mạng',
        lang: 'vi',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
      },
    }),
  ],
});
