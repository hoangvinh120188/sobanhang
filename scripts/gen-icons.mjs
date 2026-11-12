// Sinh icon PNG cho PWA từ public/favicon.svg. Chạy: node scripts/gen-icons.mjs
// Dùng Edge/Chrome có sẵn trên máy ở chế độ chạy ngầm để vẽ SVG, không cần cài thư viện ảnh.
// PNG được vẽ nền vuông phủ kín (bỏ bo góc): iPhone và Android tự bo, góc trong suốt sẽ thành màu đen.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const exe = BROWSERS.find((p) => existsSync(p));
if (!exe) throw new Error('Không tìm thấy Edge hoặc Chrome để vẽ icon');

// Bỏ bo góc của khung ngoài: rx="14" trên hình chữ nhật 64x64 đầu tiên (clipPath)
const svg = readFileSync('public/favicon.svg', 'utf8').replace('<rect width="64" height="64" rx="14"/>', '<rect width="64" height="64"/>');

const dir = mkdtempSync(join(tmpdir(), 'sbh-icons-'));
try {
  for (const [name, size] of [
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['apple-touch-icon.png', 180],
  ]) {
    const page = join(dir, `${size}.html`);
    writeFileSync(
      page,
      `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}` +
        `svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`,
    );
    execFileSync(
      exe,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${size},${size}`,
        `--screenshot=${resolve('public', name)}`,
        `file:///${page.replace(/\\/g, '/')}`,
      ],
      { stdio: 'ignore', timeout: 60000 },
    );
    const png = readFileSync(resolve('public', name));
    if (png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) throw new Error(`${name} sai kích thước`);
    console.log('Đã tạo', name);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
