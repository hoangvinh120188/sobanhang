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
export function buildVietQR(p: {
  bin: string;
  accountNo: string;
  amount?: number;
  memo?: string;
  reference?: string;
}): string {
  const amount = p.amount && p.amount > 0 ? Math.round(p.amount) : 0;
  const memo = p.memo ? sanitizeMemo(p.memo) : '';
  const reference = p.reference ? p.reference.trim().slice(0, 99) : '';
  const extra = (reference ? tlv('05', reference) : '') + (memo ? tlv('08', memo) : '');
  const beneficiary = tlv('00', p.bin.trim()) + tlv('01', p.accountNo.trim());
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  let s =
    tlv('00', '01') +
    tlv('01', amount ? '12' : '11') +
    tlv('38', merchant) +
    tlv('53', '704') +
    (amount ? tlv('54', String(amount)) : '') +
    tlv('58', 'VN') +
    (extra ? tlv('62', extra) : '');
  s += '6304';
  return s + crc16(s);
}

export function bankReady(bank: { bin: string; accountNo: string }): boolean {
  return /^\d{6}$/.test(bank.bin.trim()) && bank.accountNo.trim().length >= 4;
}

/**
 * Danh sách mã BIN ngân hàng và ví điện tử hỗ trợ VietQR, sắp xếp theo tên.
 * Nguồn: vietnam-qr-pay (MIT, © xuannghia) https://github.com/xuannghia/vietnam-qr-pay
 */
export const BANKS: { bin: string; name: string }[] = [
  { bin: '970425', name: 'AB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970409', name: 'BacA Bank' },
  { bin: '970438', name: 'BaoViet Bank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970454', name: 'BVBank' },
  { bin: '546034', name: 'CAKE by VPBank' },
  { bin: '970444', name: 'CB Bank' },
  { bin: '422589', name: 'CIMB Bank' },
  { bin: '970446', name: 'Co-op Bank' },
  { bin: '796500', name: 'DBS Bank' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970408', name: 'GPBank' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970442', name: 'HongLeong Bank' },
  { bin: '458761', name: 'HSBC Vietnam' },
  { bin: '970456', name: 'IBK HCM' },
  { bin: '970455', name: 'IBK HN' },
  { bin: '970434', name: 'Indovina Bank' },
  { bin: '668888', name: 'Kasikornbank' },
  { bin: '970452', name: 'KienlongBank' },
  { bin: '970463', name: 'Kookmin Bank HCM' },
  { bin: '970462', name: 'Kookmin Bank HN' },
  { bin: '963369', name: 'Liobank' },
  { bin: '970449', name: 'LPBank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970414', name: 'MBV' },
  { bin: '971025', name: 'MoMo' },
  { bin: '970426', name: 'MSB' },
  { bin: '970428', name: 'Nam A Bank' },
  { bin: '970419', name: 'NCB Bank' },
  { bin: '801011', name: 'Nonghyup Bank' },
  { bin: '970448', name: 'OCB Bank' },
  { bin: '970430', name: 'PG Bank' },
  { bin: '970439', name: 'Public Bank Vietnam' },
  { bin: '970412', name: 'PVcomBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970400', name: 'SaigonBank' },
  { bin: '970429', name: 'SCB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970443', name: 'SHB' },
  { bin: '970424', name: 'Shinhan Bank' },
  { bin: '970410', name: 'Standard Chartered Vietnam' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '963388', name: 'Timo' },
  { bin: '970423', name: 'TPBank' },
  { bin: '546035', name: 'Ubank by VPBank' },
  { bin: '970458', name: 'United Overseas Bank Vietnam' },
  { bin: '970441', name: 'VIB' },
  { bin: '970427', name: 'VietABank' },
  { bin: '970433', name: 'VietBank' },
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970421', name: 'VietNgaBank' },
  { bin: '970406', name: 'Vikki Bank' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970457', name: 'Woori Bank' },
].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
