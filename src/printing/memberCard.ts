import QRCode from 'qrcode';
import type { Customer, Settings } from '../db/schema';
import { memberQrPayload } from '../domain/checkin';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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
    if (ctx.measureText(line).width > maxWidth) {
      let chunk = '';
      for (const ch of line) {
        if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      line = chunk;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

/**
 * Vẽ ảnh thẻ hội viên có mã QR (`SBH-HV:<id>`) để gửi qua Zalo hoặc in.
 */
export async function renderMemberCard(
  customer: Pick<Customer, 'id' | 'name' | 'phone' | 'level'>,
  settings: Pick<Settings, 'shopName'>,
): Promise<HTMLCanvasElement> {
  const W = 720;
  const H = 420;
  const PAD = 36;
  const QR_SIZE = 228;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Thanh màu phẳng trên cùng
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, W, 14);

  // Viền thẻ phẳng
  ctx.strokeStyle = '#e7e5e4';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  // Mã QR bên phải
  const qrX = W - PAD - QR_SIZE;
  const qrY = 92;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, memberQrPayload(customer.id), {
    width: QR_SIZE,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
  ctx.drawImage(qrCanvas, qrX, qrY, QR_SIZE, QR_SIZE);

  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 4, qrY - 4, QR_SIZE + 8, QR_SIZE + 8);

  // Nội dung chữ bên trái
  const textMaxW = qrX - PAD - 28;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  let y = 40;
  if (settings.shopName) {
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = '#047857';
    for (const l of wrapText(ctx, settings.shopName, W - PAD * 2).slice(0, 1)) {
      ctx.fillText(l, PAD, y);
      y += 30;
    }
  }

  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = '#78716c';
  ctx.fillText('THẺ HỘI VIÊN', PAD, y + 4);
  y += 42;

  ctx.font = `700 34px ${FONT}`;
  ctx.fillStyle = '#1c1917';
  const nameLines = wrapText(ctx, customer.name, textMaxW).slice(0, 2);
  for (const l of nameLines) {
    ctx.fillText(l, PAD, y);
    y += 44;
  }

  y += 10;
  if (customer.phone) {
    ctx.font = `500 22px ${FONT}`;
    ctx.fillStyle = '#44403c';
    ctx.fillText(customer.phone, PAD, y);
    y += 34;
  }

  if (customer.level) {
    ctx.font = `600 20px ${FONT}`;
    const label = customer.level;
    const pillW = Math.min(textMaxW, Math.ceil(ctx.measureText(label).width) + 28);
    const pillH = 38;
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(PAD, y + 4, pillW, pillH);
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD, y + 4, pillW, pillH);
    ctx.fillStyle = '#047857';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, PAD + 14, y + 4 + pillH / 2);
    ctx.textBaseline = 'top';
  }

  // Ghi chú cuối thẻ
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = '#78716c';
  ctx.fillText('Đưa mã QR cho lễ tân quét khi tới tập', PAD, H - PAD - 22);

  return canvas;
}
