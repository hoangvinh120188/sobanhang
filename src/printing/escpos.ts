/* In hóa đơn ra máy in nhiệt Bluetooth (BLE) bằng lệnh ESC/POS. Chỉ chạy trên Chrome Android / máy tính. */

// Các service UUID phổ biến của máy in nhiệt BLE giá rẻ
const PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

// Web Bluetooth chưa có trong kiểu dữ liệu chuẩn của TypeScript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bt = any;

let cachedDevice: Bt = null;
let cachedChar: Bt = null;

export function bluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

/** Đổi canvas thành lệnh in ảnh raster (GS v 0), 1 bit mỗi điểm. */
export function canvasToEscPos(canvas: HTMLCanvasElement): Uint8Array {
  const w = canvas.width;
  const h = canvas.height;
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const bytesPerRow = Math.ceil(w / 8);
  const BAND = 200; // in từng dải để máy in bộ đệm nhỏ không bị tràn
  const parts: number[] = [0x1b, 0x40]; // ESC @ : khởi động lại máy in

  for (let top = 0; top < h; top += BAND) {
    const rows = Math.min(BAND, h - top);
    parts.push(0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, rows & 0xff, rows >> 8);
    for (let y = top; y < top + rows; y++) {
      for (let bx = 0; bx < bytesPerRow; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          if (x >= w) continue;
          const i = (y * w + x) * 4;
          const lum = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
          if (rgba[i + 3] > 128 && lum < 160) byte |= 0x80 >> bit;
        }
        parts.push(byte);
      }
    }
  }
  parts.push(0x1b, 0x64, 0x04); // ESC d 4 : đẩy giấy 4 dòng
  return new Uint8Array(parts);
}

async function connect(): Promise<Bt> {
  if (cachedChar && cachedDevice?.gatt?.connected) return cachedChar;
  const bt = (navigator as Bt).bluetooth;
  if (!cachedDevice) {
    cachedDevice = await bt.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES });
  }
  const server = await cachedDevice.gatt.connect();
  for (const service of await server.getPrimaryServices()) {
    for (const ch of await service.getCharacteristics()) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) {
        cachedChar = ch;
        return ch;
      }
    }
  }
  cachedDevice = null;
  throw new Error('Thiết bị này không phải máy in được hỗ trợ');
}

export function forgetPrinter() {
  try {
    cachedDevice?.gatt?.disconnect();
  } catch {
    // bỏ qua
  }
  cachedDevice = null;
  cachedChar = null;
}

export async function printBluetooth(canvas: HTMLCanvasElement): Promise<void> {
  if (!bluetoothSupported()) throw new Error('Máy này không in Bluetooth được. Hãy dùng "Chia sẻ" hoặc "In thường"');
  let ch: Bt;
  try {
    ch = await connect();
  } catch (e) {
    cachedChar = null;
    if (e instanceof Error && e.name === 'NotFoundError') throw new Error('Chưa chọn máy in');
    throw e;
  }
  const data = canvasToEscPos(canvas);
  const CHUNK = 180;
  try {
    for (let i = 0; i < data.length; i += CHUNK) {
      const slice = data.slice(i, i + CHUNK);
      if (ch.properties.writeWithoutResponse) {
        await ch.writeValueWithoutResponse(slice);
        await new Promise((r) => setTimeout(r, 15));
      } else {
        await ch.writeValue(slice);
      }
    }
  } catch (e) {
    forgetPrinter();
    throw new Error('Mất kết nối máy in, hãy thử lại');
  }
}
