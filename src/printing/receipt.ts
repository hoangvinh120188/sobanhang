import QRCode from 'qrcode';
import type { Order, Settings } from '../db/schema';
import { fmt } from '../domain/money';
import { lineTotal, PAYMENT_LABELS, unitPrice } from '../domain/order';
import { orderNumber } from '../domain/serving';
import { fmtDateTime } from '../domain/util';
import { bankReady, buildVietQR } from '../domain/vietqr';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không tải được ảnh'));
    img.src = src;
  });
}

/** Chuỗi VietQR cho một đơn hàng, hoặc null nếu chưa cài tài khoản ngân hàng. */
export function orderQrPayload(order: Pick<Order, 'total' | 'code'>, settings: Settings): string | null {
  if (!bankReady(settings.bank)) return null;
  return buildVietQR({
    bin: settings.bank.bin,
    accountNo: settings.bank.accountNo,
    amount: order.total,
    memo: `DH ${order.code}`,
    reference: settings.bank.reference,
  });
}

/** Tạo bộ vẽ bill trên canvas khổ 58mm (384px) hoặc 80mm (576px), dùng chung cho hóa đơn và phiếu bếp. */
export function createTicketCanvas(paperWidth: 58 | 80) {
  const W = paperWidth === 80 ? 576 : 384;
  const PAD = 8;
  const scale = W / 384;
  const size = (n: number) => Math.round(n * (scale > 1 ? 1.2 : 1));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 6000;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'top';
  let y = PAD;

  const setFont = (px: number, bold = false) => {
    ctx.font = `${bold ? '700' : '500'} ${size(px)}px ${FONT}`;
    return Math.round(size(px) * 1.3);
  };

  const wrap = (text: string, maxWidth: number): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  const center = (text: string, px: number, bold = false) => {
    if (!text) return;
    const lh = setFont(px, bold);
    ctx.textAlign = 'center';
    for (const l of wrap(text, W - PAD * 2)) {
      ctx.fillText(l, W / 2, y);
      y += lh;
    }
  };

  /** Chữ bên trái tự xuống dòng, số bên phải nằm ở dòng đầu. */
  const row = (left: string, right: string, px = 22, bold = false) => {
    const lh = setFont(px, bold);
    const rightW = right ? ctx.measureText(right).width + 12 : 0;
    ctx.textAlign = 'right';
    ctx.fillText(right, W - PAD, y);
    ctx.textAlign = 'left';
    for (const l of wrap(left, W - PAD * 2 - rightW)) {
      ctx.fillText(l, PAD, y);
      y += lh;
    }
  };

  const rule = () => {
    y += 6;
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    y += 10;
  };

  const space = (px: number) => {
    y += px;
  };

  const drawImage = (img: CanvasImageSource, x: number, w: number, h: number) => {
    ctx.drawImage(img, x, y, w, h);
    y += h;
  };

  const callNumberBox = (num: number) => {
    const text = String(num);
    const labelPx = size(20);
    const numPx = size(96);
    const padX = size(24);
    const padTop = size(10);
    const padBottom = size(6);

    ctx.font = `700 ${numPx}px ${FONT}`;
    const numW = ctx.measureText(text).width;
    const boxW = Math.min(W - PAD * 2, Math.max(size(220), Math.ceil(numW + padX * 2)));
    const boxX = Math.round((W - boxW) / 2);
    const boxY = y;

    const labelStep = labelPx;
    const numAdvance = Math.round(numPx * 0.98);
    const boxH = padTop + labelStep + numAdvance + padBottom;

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeRect(boxX + 1.5, boxY + 1.5, boxW - 3, boxH - 3);

    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.font = `700 ${labelPx}px ${FONT}`;
    ctx.fillText('SỐ', W / 2, boxY + padTop);

    ctx.font = `700 ${numPx}px ${FONT}`;
    ctx.fillText(text, W / 2, boxY + padTop + labelStep);

    y = boxY + boxH;
  };

  const crop = () => {
    const out = document.createElement('canvas');
    out.width = W;
    out.height = y;
    out.getContext('2d')!.drawImage(canvas, 0, 0);
    return out;
  };

  return { W, PAD, scale, center, row, rule, space, drawImage, callNumberBox, crop };
}

/**
 * Vẽ hóa đơn ra canvas. Vẽ thành ảnh để máy in nhiệt nào cũng in đúng dấu tiếng Việt.
 * Khổ 58mm = 384 điểm, 80mm = 576 điểm.
 */
export async function renderReceipt(order: Order, settings: Settings): Promise<HTMLCanvasElement> {
  const t = createTicketCanvas(settings.paperWidth);
  const { W, PAD, scale, center, row, rule } = t;

  if (settings.logo) {
    try {
      const logo = await loadImage(settings.logo);
      const h = Math.round(96 * scale);
      const w = Math.round((logo.width / logo.height) * h);
      t.drawImage(logo, (W - w) / 2, w, h);
      t.space(8);
    } catch {
      // Không có logo thì bỏ qua
    }
  }
  center(settings.shopName, 30, true);
  if (order.serving) {
    t.space(6);
    t.callNumberBox(orderNumber(order));
    t.space(8);
  }
  center(settings.address, 20);
  center(settings.phone ? `ĐT: ${settings.phone}` : '', 20);
  t.space(6);
  center(order.status === 'open' ? 'PHIẾU TẠM TÍNH' : 'HOÁ ĐƠN BÁN HÀNG', 24, true);
  t.space(4);
  row(`Số: ${order.code}`, fmtDateTime(order.paidAt ?? order.createdAt), 20);
  if (order.tableName) row(order.tableName, '', 20);
  if (order.customerName) row(`Khách: ${order.customerName}`, '', 20);
  rule();

  for (const it of order.items) {
    row(it.name, fmt(lineTotal(it)), 22, true);
    const extras = it.modifiers.map((m) => m.name).join(', ');
    row(`${it.qty} x ${fmt(unitPrice(it))}${extras ? ` (${extras})` : ''}`, '', 19);
    if (it.note) row(`Ghi chú: ${it.note}`, '', 19);
    t.space(4);
  }
  rule();

  if (order.discount > 0) {
    row('Tạm tính', fmt(order.subtotal), 21);
    row('Giảm giá', `-${fmt(order.discount)}`, 21);
  }
  row('TỔNG CỘNG', `${fmt(order.total)}đ`, 28, true);
  if (order.status === 'paid' && order.paymentMethod) {
    row('Thanh toán', PAYMENT_LABELS[order.paymentMethod], 21);
    if (order.paymentMethod === 'cash' && order.cashReceived && order.cashReceived > order.total) {
      row('Khách đưa', fmt(order.cashReceived), 21);
      row('Tiền thối', fmt(order.cashReceived - order.total), 21);
    }
  }
  if (order.note) row(`Ghi chú: ${order.note}`, '', 19);

  // Phiếu tạm tính in kèm mã QR để khách chuyển khoản
  const payload = order.status === 'open' && order.total > 0 ? orderQrPayload(order, settings) : null;
  if (payload) {
    rule();
    center('Quét mã để chuyển khoản', 20, true);
    const qrSize = Math.round(W * 0.62);
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, payload, { width: qrSize, margin: 1, errorCorrectionLevel: 'M' });
    t.drawImage(qr, (W - qrSize) / 2, qrSize, qrSize);
    t.space(4);
    center(settings.bank.accountName, 20);
    center(`STK: ${settings.bank.accountNo}`, 20);
  }

  t.space(10);
  center(settings.receiptFooter, 20);
  t.space(PAD + 8);

  return t.crop();
}
