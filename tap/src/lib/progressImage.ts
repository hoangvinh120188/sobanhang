import QRCode from 'qrcode';
import { fmtDateTime } from '../../../src/domain/util';
import type { Program } from '../db';
import { formatDecimalVi } from '../domain/body';
import type { MonthProgressSummary } from '../domain/monthProgress';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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

/** Vẽ ảnh tổng kết tiến độ tháng (720px, nền trắng, màu xanh dương #2563eb) để chia sẻ qua Zalo. */
export async function renderMonthProgressImage(
  summary: MonthProgressSummary,
  userName?: string,
): Promise<HTMLCanvasElement> {
  const W = 720;
  const PAD = 36;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 3000;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, canvas.height);

  // Thanh màu nhận diện phẳng trên cùng
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, W, 12);

  ctx.textBaseline = 'top';
  let y = 36;

  const setFont = (px: number, weight: '500' | '600' | '700' = '500') => {
    ctx.font = `${weight} ${px}px ${FONT}`;
    return Math.round(px * 1.38);
  };

  const textLines = (
    text: string,
    opts: { px?: number; weight?: '500' | '600' | '700'; color?: string; x?: number } = {},
  ) => {
    if (!text) return;
    const { px = 22, weight = '500', color = '#1c1917', x = PAD } = opts;
    const lh = setFont(px, weight);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    for (const l of wrapLines(ctx, text, W - PAD - x)) {
      ctx.fillText(l, x, y);
      y += lh;
    }
  };

  const section = (title: string) => {
    y += 14;
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    y += 18;
    textLines(title, { px: 20, weight: '700', color: '#1d4ed8' });
    y += 6;
  };

  const row = (left: string, right: string, opts: { bold?: boolean; color?: string } = {}) => {
    const { bold = false, color = '#1c1917' } = opts;
    const lh = setFont(24, bold ? '700' : '500');
    const rightW = right ? ctx.measureText(right).width + 16 : 0;
    if (right) {
      ctx.fillStyle = color;
      ctx.textAlign = 'right';
      ctx.fillText(right, W - PAD, y);
    }
    ctx.fillStyle = bold ? '#1c1917' : '#44403c';
    ctx.textAlign = 'left';
    for (const l of wrapLines(ctx, left, W - PAD * 2 - rightW)) {
      ctx.fillText(l, PAD, y);
      y += lh;
    }
    y += 6;
  };

  if (userName?.trim()) {
    textLines(userName.trim(), { px: 24, weight: '600', color: '#1d4ed8' });
    y += 4;
  }
  textLines(`TIẾN ĐỘ TẬP THÁNG ${summary.monthLabel}`, { px: 34, weight: '700', color: '#1c1917' });
  y += 14;

  // 3 ô tóm tắt chính
  const gap = 14;
  const boxW = (W - PAD * 2 - gap * 2) / 3;
  const boxH = 104;
  const stats = [
    { label: 'Số buổi tập', value: `${summary.workoutCount} buổi` },
    { label: 'Tổng khối lượng', value: `${summary.totalVolumeKg.toLocaleString('vi-VN')} kg` },
    { label: 'Số hiệp xong', value: `${summary.totalSets} hiệp` },
  ];
  stats.forEach((st, idx) => {
    const bx = PAD + idx * (boxW + gap);
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(bx, y, boxW, boxH);
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, y + 1, boxW - 2, boxH - 2);

    ctx.textAlign = 'center';
    setFont(18, '500');
    ctx.fillStyle = '#1e40af';
    ctx.fillText(st.label, bx + boxW / 2, y + 18);

    setFont(26, '700');
    ctx.fillStyle = '#1c1917';
    ctx.fillText(st.value, bx + boxW / 2, y + 50, boxW - 16);
  });
  ctx.textAlign = 'left';
  y += boxH + 10;

  if (summary.totalMinutes > 0) {
    textLines(`Tổng thời gian tập: ${summary.totalMinutes.toLocaleString('vi-VN')} phút`, {
      px: 21,
      color: '#57534e',
    });
  }

  section('CÂN NẶNG TRONG THÁNG');
  if (!summary.weightProgress) {
    textLines('Chưa ghi cân nặng trong tháng này', { px: 22, color: '#78716c' });
  } else {
    const wp = summary.weightProgress;
    if (wp.count === 1 || wp.startDayKey === wp.currentDayKey) {
      row('Cân nặng ghi nhận', `${formatDecimalVi(wp.currentWeightKg)} kg`, { bold: true });
    } else {
      row('Đầu tháng', `${formatDecimalVi(wp.startWeightKg)} kg`);
      row('Cuối tháng', `${formatDecimalVi(wp.currentWeightKg)} kg`, { bold: true });
      const sign = wp.deltaKg > 0 ? '+' : '';
      const deltaText =
        wp.deltaKg === 0 ? 'Không đổi' : `${sign}${formatDecimalVi(wp.deltaKg)} kg`;
      row('Thay đổi', deltaText, {
        bold: true,
        color: '#1d4ed8',
      });
    }
  }

  section('KỶ LỤC TRONG THÁNG');
  if (summary.records.length > 0) {
    for (const rec of summary.records.slice(0, 8)) {
      row(`${rec.exerciseName} · ${rec.label}`, `${formatDecimalVi(rec.value)} ${rec.unit}`, {
        bold: true,
        color: '#1d4ed8',
      });
    }
  } else if (summary.highlights.length > 0) {
    textLines('Thành tích tốt nhất trong tháng', { px: 20, color: '#57534e' });
    y += 4;
    for (const h of summary.highlights.slice(0, 6)) {
      row(h.exerciseName, h.summary);
    }
  } else {
    textLines('Chưa có kỷ lục mới trong tháng này', { px: 22, color: '#78716c' });
  }

  y += 18;
  textLines(`Sổ Tập · Xuất lúc ${fmtDateTime(Date.now())}`, { px: 18, color: '#78716c' });

  const finalH = Math.min(canvas.height, y + PAD);
  const out = document.createElement('canvas');
  out.width = W;
  out.height = finalH;
  out.getContext('2d')!.drawImage(canvas, 0, 0, W, finalH, 0, 0, W, finalH);
  return out;
}

/** Vẽ ảnh mã QR giáo trình để gửi cho bạn tập hoặc học viên. */
export async function renderProgramQrImage(
  program: Pick<Program, 'name' | 'days'>,
  shareUrl: string,
): Promise<HTMLCanvasElement> {
  const W = 720;
  const PAD = 40;
  const QR_SIZE = 440;

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, shareUrl, {
    width: QR_SIZE,
    margin: 2,
    errorCorrectionLevel: 'M',
  });

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, canvas.height);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, W, 12);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  let y = 40;

  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('GIÁO TRÌNH SỔ TẬP', W / 2, y);
  y += 34;

  ctx.font = `700 32px ${FONT}`;
  ctx.fillStyle = '#1c1917';
  for (const line of wrapLines(ctx, program.name, W - PAD * 2).slice(0, 2)) {
    ctx.fillText(line, W / 2, y);
    y += 42;
  }

  const totalExercises = program.days.reduce((sum, d) => sum + d.exercises.length, 0);
  ctx.font = `500 22px ${FONT}`;
  ctx.fillStyle = '#57534e';
  ctx.fillText(`${program.days.length} ngày tập · ${totalExercises} bài`, W / 2, y + 4);
  y += 46;

  const qrX = (W - QR_SIZE) / 2;
  ctx.drawImage(qrCanvas, qrX, y, QR_SIZE, QR_SIZE);
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 6, y - 6, QR_SIZE + 12, QR_SIZE + 12);
  y += QR_SIZE + 28;

  ctx.font = `500 20px ${FONT}`;
  ctx.fillStyle = '#57534e';
  ctx.fillText('Quét mã QR bằng Sổ Tập hoặc camera điện thoại để nhận', W / 2, y);
  y += 48;

  const finalH = y + 20;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = finalH;
  out.getContext('2d')!.drawImage(canvas, 0, 0, W, finalH, 0, 0, W, finalH);
  return out;
}
