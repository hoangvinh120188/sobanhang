import { stripDiacritics } from './util';

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) theo chuẩn EMVCo. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/** Nội dung chuyển khoản: chỉ chữ không dấu, số, khoảng trắng; tối đa 25 ký tự. */
export function sanitizeMemo(memo: string): string {
  return stripDiacritics(memo)
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 25);
}

/**
 * Sinh chuỗi VietQR (NAPAS 247, chuyển khoản tới số tài khoản).
 * Có amount thì là mã động (dùng 1 lần), không có thì là mã tĩnh.
 */
export function buildVietQR(p: { bin: string; accountNo: string; amount?: number; memo?: string }): string {
  const amount = p.amount && p.amount > 0 ? Math.round(p.amount) : 0;
  const memo = p.memo ? sanitizeMemo(p.memo) : '';
  const beneficiary = tlv('00', p.bin.trim()) + tlv('01', p.accountNo.trim());
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  let s =
    tlv('00', '01') +
    tlv('01', amount ? '12' : '11') +
    tlv('38', merchant) +
    tlv('53', '704') +
    (amount ? tlv('54', String(amount)) : '') +
    tlv('58', 'VN') +
    (memo ? tlv('62', tlv('08', memo)) : '');
  s += '6304';
  return s + crc16(s);
}

export function bankReady(bank: { bin: string; accountNo: string }): boolean {
  return /^\d{6}$/.test(bank.bin.trim()) && bank.accountNo.trim().length >= 4;
}

/** Mã BIN các ngân hàng phổ biến. */
export const BANKS: { bin: string; name: string }[] = [
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970441', name: 'VIB' },
  { bin: '970443', name: 'SHB' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970426', name: 'MSB' },
  { bin: '970448', name: 'OCB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970449', name: 'LPBank' },
  { bin: '970428', name: 'Nam A Bank' },
  { bin: '970409', name: 'Bac A Bank' },
  { bin: '970425', name: 'ABBank' },
  { bin: '970429', name: 'SCB' },
  { bin: '970412', name: 'PVcomBank' },
  { bin: '970452', name: 'KienlongBank' },
  { bin: '970454', name: 'BVBank (Bản Việt)' },
  { bin: '970419', name: 'NCB' },
  { bin: '970433', name: 'VietBank' },
  { bin: '970430', name: 'PG Bank' },
  { bin: '970438', name: 'BaoViet Bank' },
  { bin: '970400', name: 'Saigonbank' },
];
