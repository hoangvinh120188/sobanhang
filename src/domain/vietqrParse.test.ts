import { describe, expect, it } from 'vitest';
import { defaultSettings, type Order } from '../db/schema';
import { orderQrPayload } from '../printing/receipt';
import { BANKS, buildVietQR, crc16 } from './vietqr';
import { parseBankQR } from './vietqrParse';

const SAMPLE_ACB =
  '00020101021138530010A0000007270123000697041601092576788590208QRIBFTTA53037045802VN6304AE9F';
const SAMPLE_MOMO =
  '00020101021138620010A000000727013200069710250118PSP1234567890000000208QRIBFTTA53037045802VN62190515MOMOW2W123456786304821F';

// Danh sách BIN cũ trước khi mở rộng danh sách ngân hàng từ vietnam-qr-pay
const OLD_BINS = [
  '970436',
  '970415',
  '970418',
  '970405',
  '970422',
  '970407',
  '970416',
  '970432',
  '970423',
  '970403',
  '970437',
  '970441',
  '970443',
  '970431',
  '970426',
  '970448',
  '970440',
  '970449',
  '970428',
  '970409',
  '970425',
  '970429',
  '970412',
  '970452',
  '970454',
  '970419',
  '970433',
  '970430',
  '970438',
  '970400',
];

function buildWithCrc(bodyWithoutCrc: string): string {
  const s = `${bodyWithoutCrc}6304`;
  return s + crc16(s);
}

describe('parseBankQR', () => {
  it('đọc đúng chuỗi VietQR mẫu từ README nguồn', () => {
    expect(parseBankQR(SAMPLE_ACB)).toEqual({
      bin: '970416',
      accountNo: '257678859',
    });
  });

  it('đọc đúng chuỗi MoMo mẫu kèm reference', () => {
    expect(parseBankQR(SAMPLE_MOMO)).toEqual({
      bin: '971025',
      accountNo: 'PSP123456789000000',
      reference: 'MOMOW2W12345678',
    });
  });

  it('đọc được tên chủ/tên điểm bán nếu có trường 59', () => {
    const qr = buildWithCrc(
      '00020101021138540010A00000072701240006970436011001234567890208QRIBFTTA53037045802VN5912NGUYEN VAN A',
    );
    expect(parseBankQR(qr)).toEqual({
      bin: '970436',
      accountNo: '0123456789',
      merchantName: 'NGUYEN VAN A',
    });
  });

  it('crc16 khớp với kết quả tham chiếu chuẩn EMVCo / vietnam-qr-pay', () => {
    expect(crc16('123456789')).toBe('29B1');
    expect(crc16(SAMPLE_ACB.slice(0, -4))).toBe('AE9F');
    expect(crc16(SAMPLE_MOMO.slice(0, -4))).toBe('821F');
  });

  it('vòng tròn buildVietQR -> parseBankQR giữ đúng bin, số tài khoản và reference', () => {
    const payload = buildVietQR({
      bin: '970436',
      accountNo: '0123456789',
      amount: 45_000,
      memo: 'DH 1111-003',
    });
    expect(parseBankQR(payload)).toEqual({
      bin: '970436',
      accountNo: '0123456789',
    });

    const momoPayload = buildVietQR({
      bin: '971025',
      accountNo: 'PSP123456789000000',
      amount: 55_000,
      memo: 'DH 1111-004',
      reference: 'MOMOW2W12345678',
    });
    expect(momoPayload).toContain('62340515MOMOW2W123456780811DH 1111 004');
    expect(parseBankQR(momoPayload)).toEqual({
      bin: '971025',
      accountNo: 'PSP123456789000000',
      reference: 'MOMOW2W12345678',
    });
  });

  it('trả về null khi sửa 1 ký tự, chuỗi rác hoặc chuỗi rỗng', () => {
    for (let i = 0; i < SAMPLE_ACB.length; i++) {
      const ch = SAMPLE_ACB[i] === '0' ? '1' : '0';
      const mutated = SAMPLE_ACB.slice(0, i) + ch + SAMPLE_ACB.slice(i + 1);
      expect(parseBankQR(mutated)).toBeNull();
    }

    expect(parseBankQR('')).toBeNull();
    expect(parseBankQR('   ')).toBeNull();
    expect(parseBankQR('https://example.com')).toBeNull();
    expect(parseBankQR('0002016304FFFF')).toBeNull();
    expect(parseBankQR(null as unknown as string)).toBeNull();
  });

  it('từ chối mã QR không phải VietQR hoặc thiếu BIN / số tài khoản dù CRC đúng', () => {
    const vnpay = buildWithCrc('00020101021126280010A0000007750110MERCHANT0153037045802VN');
    expect(parseBankQR(vnpay)).toBeNull();

    const wrongGuid = buildWithCrc('00020101021138360010A000000775011800069704160104123453037045802VN');
    expect(parseBankQR(wrongGuid)).toBeNull();

    const missingAccount = buildWithCrc('00020101021138280010A0000007270110000697041653037045802VN');
    expect(parseBankQR(missingAccount)).toBeNull();
  });
});

describe('orderQrPayload với reference', () => {
  it('truyền reference từ settings.bank vào chuỗi QR của đơn hàng', () => {
    const settings = {
      ...defaultSettings(),
      bank: {
        bin: '971025',
        accountNo: 'PSP123456789000000',
        accountName: 'TIEM BANH MI',
        reference: 'MOMOW2W12345678',
      },
    };
    const order: Pick<Order, 'total' | 'code'> = { total: 35_000, code: '1711-001' };
    const payload = orderQrPayload(order, settings);
    expect(payload).not.toBeNull();
    expect(parseBankQR(payload!)).toEqual({
      bin: '971025',
      accountNo: 'PSP123456789000000',
      reference: 'MOMOW2W12345678',
    });
  });
});

describe('BANKS', () => {
  it('giữ đủ mọi BIN của danh sách cũ, có MoMo, không trùng BIN và sắp theo tên', () => {
    const bins = BANKS.map((b) => b.bin);
    for (const oldBin of OLD_BINS) {
      expect(bins).toContain(oldBin);
    }
    expect(bins).toContain('971025'); // MoMo
    expect(new Set(bins).size).toBe(bins.length);
    for (const b of BANKS) {
      expect(b.bin).toMatch(/^\d{6}$/);
      expect(b.name.trim().length).toBeGreaterThan(0);
    }
    const sorted = [...BANKS].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    expect(BANKS).toEqual(sorted);
  });
});
