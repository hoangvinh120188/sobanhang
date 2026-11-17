import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canvasToEscPos } from './escpos';
import {
  findUsbProfile,
  forgetUsbPrinter,
  getUsbPrinterKind,
  printUsb,
  printUsbBytes,
  serialSupported,
  setUsbPrinterKind,
  splitChunks,
  USB_PRINTER_KIND_KEY,
  usbDirectSupported,
  usbSupported,
  writeChunked,
} from './usb';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

function createFakeCanvas(width = 16, height = 4): HTMLCanvasElement {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const black = i % 3 === 0;
    data[i * 4] = black ? 0 : 255;
    data[i * 4 + 1] = black ? 0 : 255;
    data[i * 4 + 2] = black ? 0 : 255;
    data[i * 4 + 3] = 255;
  }
  return {
    width,
    height,
    getContext: () => ({
      getImageData: () => ({ data }),
    }),
  } as unknown as HTMLCanvasElement;
}

function createMockSerialPort(options?: { failOnWriteCall?: number }) {
  const written: Uint8Array[] = [];
  let writeCallCount = 0;
  const releaseLock = vi.fn();
  const write = vi.fn(async (chunk: Uint8Array) => {
    writeCallCount += 1;
    if (options?.failOnWriteCall === writeCallCount) {
      const err = new Error('Device disconnected');
      err.name = 'NetworkError';
      throw err;
    }
    written.push(new Uint8Array(chunk));
  });
  const port = {
    open: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    forget: vi.fn(async () => undefined),
    writable: {
      getWriter: vi.fn(() => ({ write, releaseLock })),
    },
  };
  return { port, written, write, releaseLock };
}

function createMockUsbDevice(options?: {
  vendorId?: number;
  productId?: number;
  endpointNumber?: number;
  claimError?: Error;
}) {
  const transferred: Uint8Array[] = [];
  const device = {
    vendorId: options?.vendorId ?? 0x1fc9,
    productId: options?.productId ?? 0x2016,
    opened: false,
    configuration: {
      configurationValue: 1,
      interfaces: [
        {
          interfaceNumber: 0,
          alternate: {
            endpoints: [
              { direction: 'in', endpointNumber: 1 },
              { direction: 'out', endpointNumber: options?.endpointNumber ?? 2 },
            ],
          },
        },
      ],
    },
    open: vi.fn(async () => {
      device.opened = true;
    }),
    close: vi.fn(async () => {
      device.opened = false;
    }),
    forget: vi.fn(async () => undefined),
    selectConfiguration: vi.fn(async () => undefined),
    claimInterface: vi.fn(async () => {
      if (options?.claimError) throw options.claimError;
    }),
    reset: vi.fn(async () => undefined),
    transferOut: vi.fn(async (_ep: number, data: Uint8Array) => {
      transferred.push(new Uint8Array(data));
      return { status: 'ok', bytesWritten: data.length };
    }),
  };
  return { device, transferred };
}

describe('splitChunks và writeChunked', () => {
  it('chia khúc đúng độ dài và không làm mất byte', () => {
    const input = Uint8Array.from({ length: 11 }, (_, i) => i + 1);
    const chunks = splitChunks(input, 4);

    expect(chunks.map((c) => c.length)).toEqual([4, 4, 3]);
    expect(concatChunks(chunks)).toEqual(input);
  });

  it('xử lý mảng rỗng và mảng nhỏ hơn kích thước khúc', () => {
    expect(splitChunks(new Uint8Array(0), 10)).toEqual([]);

    const small = Uint8Array.from([0x1b, 0x40]);
    const chunks = splitChunks(small, 10);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toEqual(small);
  });

  it('báo lỗi nếu kích thước khúc không hợp lệ', () => {
    expect(() => splitChunks(new Uint8Array([1, 2]), 0)).toThrow(RangeError);
    expect(() => splitChunks(new Uint8Array([1, 2]), -5)).toThrow(RangeError);
  });

  it('writeChunked gửi tuần tự đủ tất cả các khúc', async () => {
    const input = Uint8Array.from({ length: 10 }, (_, i) => i * 7);
    const received: Uint8Array[] = [];

    await writeChunked(
      async (chunk) => {
        received.push(chunk);
      },
      input,
      { chunkSize: 3 },
    );

    expect(received.map((c) => c.length)).toEqual([3, 3, 3, 1]);
    expect(concatChunks(received)).toEqual(input);
  });
});

describe('hỗ trợ USB và lưu sbh.usbPrinterKind', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(async () => {
    await forgetUsbPrinter();
    vi.unstubAllGlobals();
  });

  it('khi không có navigator.serial và navigator.usb thì usbSupported là false và printUsb báo lỗi rõ ràng', async () => {
    vi.stubGlobal('navigator', {});
    expect(usbSupported()).toBe(false);
    expect(serialSupported()).toBe(false);
    expect(usbDirectSupported()).toBe(false);

    const canvas = createFakeCanvas();
    await expect(printUsb(canvas)).rejects.toThrow('Máy này không hỗ trợ in qua USB');
    await expect(printUsbBytes(new Uint8Array([0x1b, 0x40]))).rejects.toThrow('Máy này không hỗ trợ in qua USB');
  });

  it('lưu, đọc và xóa sbh.usbPrinterKind an toàn kể cả khi localStorage lỗi', () => {
    expect(getUsbPrinterKind()).toBeNull();

    setUsbPrinterKind('serial');
    expect(storage.getItem(USB_PRINTER_KIND_KEY)).toBe('serial');
    expect(getUsbPrinterKind()).toBe('serial');

    setUsbPrinterKind('usb');
    expect(getUsbPrinterKind()).toBe('usb');

    storage.setItem(USB_PRINTER_KIND_KEY, 'invalid-kind');
    expect(getUsbPrinterKind()).toBeNull();

    setUsbPrinterKind(null);
    expect(storage.getItem(USB_PRINTER_KIND_KEY)).toBeNull();
    expect(getUsbPrinterKind()).toBeNull();

    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('Blocked');
      },
      setItem() {
        throw new Error('Blocked');
      },
      removeItem() {
        throw new Error('Blocked');
      },
    });
    expect(getUsbPrinterKind()).toBeNull();
    expect(() => setUsbPrinterKind('serial')).not.toThrow();
  });
});

describe('in qua Web Serial (cổng COM)', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(async () => {
    await forgetUsbPrinter();
    vi.unstubAllGlobals();
  });

  it('mở cổng baudRate 9600, ghi đúng dữ liệu bằng canvasToEscPos và giữ cổng mở cho lần in sau', async () => {
    const { port, written, releaseLock } = createMockSerialPort();
    const requestPort = vi.fn(async () => port);
    const getPorts = vi.fn(async () => []);
    vi.stubGlobal('navigator', { serial: { requestPort, getPorts } });

    expect(usbSupported()).toBe(true);
    expect(serialSupported()).toBe(true);
    expect(usbDirectSupported()).toBe(false);

    const canvas = createFakeCanvas(32, 8);
    const expected = canvasToEscPos(canvas);

    await printUsb(canvas, { pick: true });

    expect(requestPort).toHaveBeenCalledTimes(1);
    expect(port.open).toHaveBeenCalledTimes(1);
    expect(port.open).toHaveBeenCalledWith(expect.objectContaining({ baudRate: 9600 }));
    expect(concatChunks(written)).toEqual(expected);
    expect(releaseLock).toHaveBeenCalledTimes(1);
    expect(port.close).not.toHaveBeenCalled();
    expect(getUsbPrinterKind()).toBe('serial');

    // Lần in tiếp theo dùng lại cổng đang mở, không mở lại hay hỏi chọn lại
    written.length = 0;
    await printUsb(canvas);
    expect(requestPort).toHaveBeenCalledTimes(1);
    expect(port.open).toHaveBeenCalledTimes(1);
    expect(concatChunks(written)).toEqual(expected);
  });

  it('tự dùng cổng đã cấp quyền qua getPorts() khi không pick và báo lỗi khi chưa chọn máy in', async () => {
    const { port, written } = createMockSerialPort();
    const getPorts = vi.fn(async () => [] as (typeof port)[]);
    const requestPort = vi.fn(async () => port);
    vi.stubGlobal('navigator', { serial: { getPorts, requestPort } });

    const payload = new Uint8Array([0x1b, 0x40, 0x1b, 0x64, 0x04]);
    await expect(printUsbBytes(payload)).rejects.toThrow('Chưa chọn máy in');
    expect(requestPort).not.toHaveBeenCalled();

    getPorts.mockResolvedValueOnce([port]);
    await printUsbBytes(payload);
    expect(requestPort).not.toHaveBeenCalled();
    expect(port.open).toHaveBeenCalledTimes(1);
    expect(concatChunks(written)).toEqual(payload);
  });

  it('forgetUsbPrinter đóng cổng, quên thiết bị và xóa sbh.usbPrinterKind', async () => {
    const { port } = createMockSerialPort();
    const requestPort = vi.fn(async () => port);
    const getPorts = vi.fn(async () => [port]);
    vi.stubGlobal('navigator', { serial: { requestPort, getPorts } });

    await printUsbBytes(new Uint8Array([0x1b, 0x40]), { pick: true });
    expect(getUsbPrinterKind()).toBe('serial');

    await forgetUsbPrinter();
    expect(port.close).toHaveBeenCalledTimes(1);
    expect(port.forget).toHaveBeenCalledTimes(1);
    expect(getUsbPrinterKind()).toBeNull();
  });

  it('báo lỗi "Chưa chọn máy in" khi người dùng hủy hộp chọn cổng', async () => {
    const cancelErr = new Error('No port selected');
    cancelErr.name = 'NotFoundError';
    const requestPort = vi.fn(async () => {
      throw cancelErr;
    });
    vi.stubGlobal('navigator', { serial: { requestPort, getPorts: async () => [] } });

    await expect(printUsbBytes(new Uint8Array([0x1b, 0x40]), { pick: true })).rejects.toThrow('Chưa chọn máy in');
    expect(getUsbPrinterKind()).toBeNull();
  });

  it('đóng cổng và báo mất kết nối khi ghi bị lỗi', async () => {
    const { port } = createMockSerialPort({ failOnWriteCall: 1 });
    vi.stubGlobal('navigator', {
      serial: {
        requestPort: async () => port,
        getPorts: async () => [],
      },
    });

    await expect(printUsbBytes(new Uint8Array([0x1b, 0x40]), { pick: true })).rejects.toThrow(
      'Mất kết nối máy in, hãy thử lại',
    );
    expect(port.close).toHaveBeenCalledTimes(1);
  });
});

describe('in qua WebUSB và bảng profiles', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(async () => {
    await forgetUsbPrinter();
    vi.unstubAllGlobals();
  });

  it('khớp profile máy in theo vendorId / productId từ profiles.ts', () => {
    expect(findUsbProfile({ vendorId: 0x1fc9, productId: 0x2016 })).toEqual(
      expect.objectContaining({ configuration: 1, interface: 0 }),
    );
    expect(findUsbProfile({ vendorId: 0x04b8, productId: 0x0202 })).toEqual(
      expect.objectContaining({ configuration: 1, interface: 0 }),
    );
    expect(findUsbProfile({ vendorId: 0x9999, productId: 0x0001 })).toBeNull();
  });

  it('mở interface, chọn endpoint OUT và gửi dữ liệu đúng qua transferOut', async () => {
    const { device, transferred } = createMockUsbDevice({ endpointNumber: 3 });
    const requestDevice = vi.fn(async () => device);
    const getDevices = vi.fn(async () => []);
    vi.stubGlobal('navigator', { usb: { requestDevice, getDevices } });

    const payload = Uint8Array.from({ length: 1200 }, (_, i) => i & 0xff);
    await printUsbBytes(payload, { pick: true });

    expect(requestDevice).toHaveBeenCalledTimes(1);
    expect(device.open).toHaveBeenCalledTimes(1);
    expect(device.selectConfiguration).toHaveBeenCalledWith(1);
    expect(device.claimInterface).toHaveBeenCalledWith(0);
    expect(device.reset).toHaveBeenCalledTimes(1);
    expect(device.transferOut).toHaveBeenCalledWith(3, expect.any(Uint8Array));
    expect(concatChunks(transferred)).toEqual(payload);
    expect(getUsbPrinterKind()).toBe('usb');
  });

  it('báo lỗi hướng dẫn chuyển Cổng COM khi driver Windows đang giữ máy in USB', async () => {
    const err = new Error('Access denied');
    err.name = 'SecurityError';
    const { device } = createMockUsbDevice({ claimError: err });
    vi.stubGlobal('navigator', {
      usb: {
        requestDevice: async () => device,
        getDevices: async () => [],
      },
    });

    await expect(printUsbBytes(new Uint8Array([0x1b, 0x40]), { pick: true })).rejects.toThrow(
      'Máy in đang được Windows giữ. Hãy chọn cách nối "Cổng COM" hoặc dùng "In thường"',
    );
    expect(device.close).toHaveBeenCalledTimes(1);
    expect(getUsbPrinterKind()).toBeNull();
  });
});
