// Phần kết nối USB chuyển thể từ web-escpos-printer (MIT, © 2026 GomdimApps) https://github.com/GomdimApps/web-escpos-printer

import { canvasToEscPos } from './escpos';

// Web Serial và WebUSB chưa có trong kiểu dữ liệu chuẩn của TypeScript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UsbAny = any;

export type UsbPrinterKind = 'serial' | 'usb';

export interface PrintUsbOptions {
  /** Luôn mở hộp chọn máy in của trình duyệt (phải gọi trong lúc người dùng bấm). */
  pick?: boolean;
  /** Ép dùng cách nối cụ thể ('serial' hoặc 'usb'). */
  kind?: UsbPrinterKind;
}

export interface UsbDeviceFilter {
  vendorId?: number;
  productId?: number;
  classCode?: number;
}

export interface UsbPrinterProfile {
  filters: UsbDeviceFilter[];
  configuration: number;
  interface: number;
}

export const USB_PRINTER_KIND_KEY = 'sbh.usbPrinterKind';
export const DEFAULT_USB_CHUNK_SIZE = 512;

const DEFAULT_SERIAL_OPTIONS = {
  baudRate: 9600,
  dataBits: 8,
  stopBits: 1,
  parity: 'none',
  bufferSize: 255,
  flowControl: 'none',
};

const ERR_UNSUPPORTED = 'Máy này không hỗ trợ in qua USB';
const ERR_NOT_PICKED = 'Chưa chọn máy in';
const ERR_WINDOWS_CLAIMED = 'Máy in đang được Windows giữ. Hãy chọn cách nối "Cổng COM" hoặc dùng "In thường"';
const ERR_DISCONNECTED = 'Mất kết nối máy in, hãy thử lại';

export const USB_PROFILES: UsbPrinterProfile[] = [
  // Zjiang POS-5805 / POS-8360 và tương tự
  { filters: [{ vendorId: 0x0416, productId: 0x5011 }], configuration: 1, interface: 0 },
  // MTP-II
  { filters: [{ vendorId: 0x0483, productId: 0x5840 }], configuration: 1, interface: 0 },
  // POS-8022 và các máy dùng chip STMicroelectronics
  { filters: [{ vendorId: 0x0483, productId: 0x5743 }], configuration: 1, interface: 0 },
  // Dtronic
  { filters: [{ vendorId: 0x0fe6, productId: 0x811e }], configuration: 1, interface: 0 },
  // Xprinter
  { filters: [{ vendorId: 0x1fc9, productId: 0x2016 }], configuration: 1, interface: 0 },
  // Samsung SRP / Bixolon
  { filters: [{ vendorId: 0x0419 }, { vendorId: 0x1504 }], configuration: 1, interface: 0 },
  // Epson TM
  { filters: [{ vendorId: 0x04b8 }], configuration: 1, interface: 0 },
  // Citizen
  { filters: [{ vendorId: 0x1d90 }], configuration: 1, interface: 0 },
  // HP
  { filters: [{ vendorId: 0x05d9 }], configuration: 1, interface: 0 },
  // Fujitsu
  { filters: [{ vendorId: 0x04c5 }], configuration: 1, interface: 0 },
  // Star
  { filters: [{ vendorId: 0x0519 }], configuration: 1, interface: 0 },
];

export const ALL_FILTERS: UsbDeviceFilter[] = USB_PROFILES.flatMap((profile) => profile.filters);
const USB_REQUEST_FILTERS: UsbDeviceFilter[] = [...ALL_FILTERS, { classCode: 7 }];

function matchesFilter(filter: UsbDeviceFilter, device: { vendorId?: number; productId?: number }): boolean {
  if (filter.vendorId !== undefined && filter.vendorId !== device.vendorId) return false;
  if (filter.productId !== undefined && filter.productId !== device.productId) return false;
  return true;
}

export function findUsbProfile(device: { vendorId?: number; productId?: number }): UsbPrinterProfile | null {
  return USB_PROFILES.find((profile) => profile.filters.some((filter) => matchesFilter(filter, device))) ?? null;
}

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // chế độ riêng tư: bỏ qua
    }
  },
};

export function getUsbPrinterKind(): UsbPrinterKind | null {
  const raw = store.get(USB_PRINTER_KIND_KEY);
  return raw === 'serial' || raw === 'usb' ? raw : null;
}

export function setUsbPrinterKind(kind: UsbPrinterKind | null): void {
  store.set(USB_PRINTER_KIND_KEY, kind);
}

export function serialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator && Boolean((navigator as UsbAny).serial);
}

export function usbDirectSupported(): boolean {
  return typeof navigator !== 'undefined' && 'usb' in navigator && Boolean((navigator as UsbAny).usb);
}

export function usbSupported(): boolean {
  return serialSupported() || usbDirectSupported();
}

/** Chia dữ liệu thành từng khúc để tránh tràn bộ đệm máy in. */
export function splitChunks(bytes: Uint8Array, chunkSize = DEFAULT_USB_CHUNK_SIZE): Uint8Array[] {
  if (!Number.isFinite(chunkSize) || chunkSize <= 0) {
    throw new RangeError('Kích thước khúc dữ liệu phải lớn hơn 0');
  }
  const size = Math.floor(chunkSize);
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < bytes.length; offset += size) {
    chunks.push(bytes.slice(offset, offset + size));
  }
  return chunks;
}

export async function writeChunked(
  write: (chunk: Uint8Array) => Promise<void>,
  bytes: Uint8Array,
  options?: { chunkSize?: number; sleepMs?: number },
): Promise<void> {
  const chunks = splitChunks(bytes, options?.chunkSize);
  const sleepMs = options?.sleepMs ?? 0;
  for (const chunk of chunks) {
    await write(chunk);
    if (sleepMs > 0) await new Promise((resolve) => setTimeout(resolve, sleepMs));
  }
}

let cachedSerialPort: UsbAny = null;
let cachedSerialOpen = false;
let cachedUsbDevice: UsbAny = null;
let cachedUsbEndpoint: number | null = null;

function isErrorName(err: unknown, ...names: string[]): boolean {
  return err instanceof Error && names.includes(err.name);
}

function isDriverClaimError(err: unknown): boolean {
  if (isErrorName(err, 'SecurityError', 'NetworkError')) return true;
  if (!(err instanceof Error)) return false;
  return /claim|access|denied|busy|driver|in use/i.test(err.message);
}

async function safeClose(target: UsbAny): Promise<void> {
  try {
    await target?.close?.();
  } catch {
    // bỏ qua
  }
}

async function safeForget(target: UsbAny): Promise<void> {
  try {
    await target?.forget?.();
  } catch {
    // bỏ qua
  }
}

async function getSerialPort(pick: boolean): Promise<UsbAny> {
  const serial = (navigator as UsbAny).serial;
  if (!pick && cachedSerialPort) {
    return cachedSerialPort;
  }
  if (pick) {
    let port: UsbAny;
    try {
      port = await serial.requestPort();
    } catch (e) {
      if (isErrorName(e, 'NotFoundError', 'AbortError')) throw new Error(ERR_NOT_PICKED);
      throw new Error('Không chọn được máy in USB');
    }
    if (cachedSerialPort && cachedSerialPort !== port) {
      await safeClose(cachedSerialPort);
      cachedSerialOpen = false;
    }
    return port;
  }
  const ports = (await serial.getPorts?.()) ?? [];
  if (ports.length === 0) throw new Error(ERR_NOT_PICKED);
  return ports[0];
}

async function printSerial(bytes: Uint8Array, pick: boolean): Promise<void> {
  const port = await getSerialPort(pick);
  if (port !== cachedSerialPort || !cachedSerialOpen) {
    try {
      await port.open(DEFAULT_SERIAL_OPTIONS);
    } catch (e) {
      if (!(isErrorName(e, 'InvalidStateError') && port.writable)) {
        await safeClose(port);
        if (cachedSerialPort === port) {
          cachedSerialPort = null;
          cachedSerialOpen = false;
        }
        throw new Error(ERR_DISCONNECTED);
      }
    }
    cachedSerialPort = port;
    cachedSerialOpen = true;
  }

  setUsbPrinterKind('serial');

  let writer: UsbAny = null;
  try {
    writer = port.writable?.getWriter?.();
    if (!writer) throw new Error(ERR_DISCONNECTED);
    await writeChunked((chunk) => writer.write(chunk), bytes);
  } catch {
    try {
      writer?.releaseLock?.();
    } catch {
      // bỏ qua
    }
    writer = null;
    await safeClose(port);
    cachedSerialPort = null;
    cachedSerialOpen = false;
    throw new Error(ERR_DISCONNECTED);
  } finally {
    try {
      writer?.releaseLock?.();
    } catch {
      // bỏ qua
    }
  }
}

function findOutEndpoint(device: UsbAny, interfaceNumber: number): number | null {
  const interfaces = device.configuration?.interfaces ?? [];
  const iface = interfaces.find((i: UsbAny) => i.interfaceNumber === interfaceNumber);
  const endpoints = iface?.alternate?.endpoints ?? iface?.alternates?.[0]?.endpoints ?? [];
  const out = endpoints.find((ep: UsbAny) => ep.direction === 'out');
  return typeof out?.endpointNumber === 'number' ? out.endpointNumber : null;
}

function findFallbackInterface(device: UsbAny): number {
  const interfaces = device.configuration?.interfaces ?? [];
  for (const iface of interfaces) {
    const endpoints = iface?.alternate?.endpoints ?? iface?.alternates?.[0]?.endpoints ?? [];
    if (endpoints.some((ep: UsbAny) => ep.direction === 'out')) {
      return iface.interfaceNumber;
    }
  }
  return 0;
}

async function getUsbDevice(pick: boolean): Promise<UsbAny> {
  const usb = (navigator as UsbAny).usb;
  if (!pick && cachedUsbDevice) {
    return cachedUsbDevice;
  }
  if (pick) {
    let device: UsbAny;
    try {
      device = await usb.requestDevice({ filters: USB_REQUEST_FILTERS });
    } catch (e) {
      if (isErrorName(e, 'NotFoundError', 'AbortError')) throw new Error(ERR_NOT_PICKED);
      throw new Error('Không chọn được máy in USB');
    }
    if (cachedUsbDevice && cachedUsbDevice !== device) {
      await safeClose(cachedUsbDevice);
      cachedUsbEndpoint = null;
    }
    return device;
  }
  const devices = (await usb.getDevices?.()) ?? [];
  if (devices.length === 0) throw new Error(ERR_NOT_PICKED);
  return devices[0];
}

async function openUsbDevice(device: UsbAny): Promise<number> {
  const profile = findUsbProfile(device);
  const configuration = profile?.configuration ?? device.configuration?.configurationValue ?? 1;
  try {
    await device.open();
    await device.selectConfiguration(configuration);
    const interfaceNumber = profile?.interface ?? findFallbackInterface(device);
    await device.claimInterface(interfaceNumber);
    const outEndpoint = findOutEndpoint(device, interfaceNumber);
    if (outEndpoint === null) {
      throw new Error('Thiết bị này không phải máy in được hỗ trợ');
    }
    if (typeof device.reset === 'function') {
      await device.reset();
    }
    return outEndpoint;
  } catch (e) {
    await safeClose(device);
    if (cachedUsbDevice === device) {
      cachedUsbDevice = null;
      cachedUsbEndpoint = null;
    }
    if (e instanceof Error && e.message === 'Thiết bị này không phải máy in được hỗ trợ') {
      throw e;
    }
    if (isDriverClaimError(e)) {
      throw new Error(ERR_WINDOWS_CLAIMED);
    }
    throw new Error(ERR_DISCONNECTED);
  }
}

async function printUsbDirect(bytes: Uint8Array, pick: boolean): Promise<void> {
  const device = await getUsbDevice(pick);
  let endpoint: number;
  if (device === cachedUsbDevice && cachedUsbEndpoint !== null && device.opened !== false) {
    endpoint = cachedUsbEndpoint;
  } else {
    endpoint = await openUsbDevice(device);
    cachedUsbDevice = device;
    cachedUsbEndpoint = endpoint;
  }

  setUsbPrinterKind('usb');

  try {
    await writeChunked((chunk) => device.transferOut(endpoint, chunk), bytes);
  } catch {
    await safeClose(device);
    cachedUsbDevice = null;
    cachedUsbEndpoint = null;
    throw new Error(ERR_DISCONNECTED);
  }
}

function resolvePrinterKind(explicit?: UsbPrinterKind): UsbPrinterKind {
  if (!usbSupported()) {
    throw new Error(ERR_UNSUPPORTED);
  }
  const kind = explicit ?? getUsbPrinterKind() ?? (serialSupported() ? 'serial' : 'usb');
  if (kind === 'serial' && !serialSupported()) {
    throw new Error('Trình duyệt này không hỗ trợ cổng COM (Web Serial)');
  }
  if (kind === 'usb' && !usbDirectSupported()) {
    throw new Error('Trình duyệt này không hỗ trợ in USB trực tiếp (WebUSB)');
  }
  return kind;
}

/** Gửi lệnh ESC/POS dạng mảng byte ra máy in USB. */
export async function printUsbBytes(bytes: Uint8Array, opts?: PrintUsbOptions): Promise<void> {
  const kind = resolvePrinterKind(opts?.kind);
  const pick = Boolean(opts?.pick);
  if (kind === 'serial') {
    await printSerial(bytes, pick);
  } else {
    await printUsbDirect(bytes, pick);
  }
}

/** Chuyển ảnh hóa đơn trên canvas thành lệnh ESC/POS rồi gửi ra máy in USB. */
export async function printUsb(canvas: HTMLCanvasElement, opts?: PrintUsbOptions): Promise<void> {
  if (!usbSupported()) {
    throw new Error(ERR_UNSUPPORTED);
  }
  const bytes = canvasToEscPos(canvas);
  await printUsbBytes(bytes, opts);
}

/** Đóng cổng, quên máy in USB đang giữ và xóa cách nối đã lưu. */
export async function forgetUsbPrinter(): Promise<void> {
  const port = cachedSerialPort;
  const device = cachedUsbDevice;
  cachedSerialPort = null;
  cachedSerialOpen = false;
  cachedUsbDevice = null;
  cachedUsbEndpoint = null;
  setUsbPrinterKind(null);

  if (port) {
    await safeClose(port);
    await safeForget(port);
  }
  if (device) {
    await safeClose(device);
    await safeForget(device);
  }

  if (serialSupported()) {
    try {
      const ports = (await (navigator as UsbAny).serial.getPorts?.()) ?? [];
      for (const p of ports) {
        if (p !== port) await safeForget(p);
      }
    } catch {
      // bỏ qua
    }
  }

  if (usbDirectSupported()) {
    try {
      const devices = (await (navigator as UsbAny).usb.getDevices?.()) ?? [];
      for (const d of devices) {
        if (d !== device) await safeForget(d);
      }
    } catch {
      // bỏ qua
    }
  }
}
