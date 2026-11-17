// Phần đọc mã QR chuyển thể từ vietnam-qr-pay (MIT, © xuannghia) https://github.com/xuannghia/vietnam-qr-pay
import { crc16 } from './vietqr';

const VIETQR_FIELD = '38';
const VIETQR_GUID = 'A000000727';
const ADDITIONAL_DATA_FIELD = '62';
const MERCHANT_NAME_FIELD = '59';
const CRC_FIELD = '63';

export interface ParsedBankQR {
  bin: string;
  accountNo: string;
  merchantName?: string;
  reference?: string;
}

/** Tách chuỗi TLV EMVCo (2 ký tự mã, 2 ký tự độ dài, giá trị). Trả về null nếu sai định dạng. */
function parseTLV(raw: string): Map<string, string> | null {
  const fields = new Map<string, string>();
  let pos = 0;
  while (pos < raw.length) {
    if (pos + 4 > raw.length) return null;
    const id = raw.slice(pos, pos + 2);
    const lenStr = raw.slice(pos + 2, pos + 4);
    if (!/^\d{2}$/.test(lenStr)) return null;
    const len = Number(lenStr);
    const end = pos + 4 + len;
    if (end > raw.length) return null;
    fields.set(id, raw.slice(pos + 4, end));
    pos = end;
  }
  return fields;
}

/**
 * Đọc chuỗi QR chuyển khoản VietQR (EMVCo, GUID A000000727 tại trường 38).
 * Sai CRC, không phải VietQR hoặc thiếu BIN / số tài khoản thì trả về null, không ném lỗi.
 */
export function parseBankQR(content: string): ParsedBankQR | null {
  if (typeof content !== 'string' || content.length < 8) return null;
  if (content.slice(-8, -4) !== '6304') return null;

  const expectedCrc = crc16(content.slice(0, -4));
  const actualCrc = content.slice(-4).toUpperCase();
  if (actualCrc !== expectedCrc) return null;

  const root = parseTLV(content);
  if (!root || root.get(CRC_FIELD)?.toUpperCase() !== expectedCrc) return null;

  const vietqrRaw = root.get(VIETQR_FIELD);
  if (!vietqrRaw) return null;

  const provider = parseTLV(vietqrRaw);
  if (!provider || provider.get('00')?.toUpperCase() !== VIETQR_GUID) return null;

  const consumerRaw = provider.get('01');
  if (!consumerRaw) return null;

  const consumer = parseTLV(consumerRaw);
  if (!consumer) return null;

  const bin = consumer.get('00')?.trim();
  const accountNo = consumer.get('01')?.trim();
  if (!bin || !accountNo) return null;

  const merchantName = root.get(MERCHANT_NAME_FIELD)?.trim() || undefined;
  const additionalRaw = root.get(ADDITIONAL_DATA_FIELD);
  const additional = additionalRaw ? parseTLV(additionalRaw) : null;
  const reference = additional?.get('05')?.trim() || undefined;

  const result: ParsedBankQR = { bin, accountNo };
  if (merchantName) result.merchantName = merchantName;
  if (reference) result.reference = reference;
  return result;
}
