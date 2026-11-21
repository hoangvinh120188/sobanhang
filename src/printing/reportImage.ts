import type { Handover, Settings, Shift, ShiftSummary } from '../db/schema';
import { fmt, vnd } from '../domain/money';
import { monthRange, type MonthReport } from '../domain/report';
import type { CategoryAmount } from '../domain/shift';
import type { TrainerMonthReport } from '../domain/trainer';
import { fmtDateTime } from '../domain/util';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

function signedVnd(n: number): string {
  if (n < 0) return `-${vnd(-n)}`;
  return vnd(n || 0);
}

/** Khung vẽ ảnh báo cáo khổ rộng 720px, nền trắng, chữ sắc nét khi gửi qua Zalo. */
function createReportCanvas() {
  const W = 720;
  const PAD = 36;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 4000;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, canvas.height);

  // Thanh màu nhận diện phẳng trên cùng
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, W, 10);

  ctx.textBaseline = 'top';
  let y = 34;

  const setFont = (px: number, weight: '500' | '600' | '700' = '500') => {
    ctx.font = `${weight} ${px}px ${FONT}`;
    return Math.round(px * 1.38);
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
    for (const l of wrap(text, W - PAD - x)) {
      ctx.fillText(l, x, y);
      y += lh;
    }
  };

  const section = (title: string) => {
    y += 14;
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    y += 18;
    textLines(title, { px: 20, weight: '700', color: '#047857' });
    y += 4;
  };

  const rule = () => {
    y += 8;
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    y += 12;
  };

  const row = (
    left: string,
    right: string,
    opts: {
      px?: number;
      bold?: boolean;
      color?: string;
      leftColor?: string;
      indent?: number;
    } = {},
  ) => {
    const { px = 24, bold = false, color = '#1c1917', leftColor = bold ? '#1c1917' : '#44403c', indent = 0 } = opts;
    const lh = setFont(px, bold ? '700' : '500');
    const rightW = right ? ctx.measureText(right).width + 16 : 0;
    if (right) {
      ctx.fillStyle = color;
      ctx.textAlign = 'right';
      ctx.fillText(right, W - PAD, y);
    }
    ctx.fillStyle = leftColor;
    ctx.textAlign = 'left';
    for (const l of wrap(left, W - PAD * 2 - indent - rightW)) {
      ctx.fillText(l, PAD + indent, y);
      y += lh;
    }
    y += 4;
  };

  const highlightBox = (
    label: string,
    value: string,
    opts: { bg: string; border: string; valueColor: string; labelColor?: string },
  ) => {
    y += 8;
    const boxH = 74;
    const boxW = W - PAD * 2;
    ctx.fillStyle = opts.bg;
    ctx.fillRect(PAD, y, boxW, boxH);
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD + 1, y + 1, boxW - 2, boxH - 2);

    ctx.textBaseline = 'middle';
    const cy = y + boxH / 2;
    setFont(24, '600');
    ctx.fillStyle = opts.labelColor ?? '#1c1917';
    ctx.textAlign = 'left';
    ctx.fillText(label, PAD + 20, cy);

    setFont(30, '700');
    ctx.fillStyle = opts.valueColor;
    ctx.textAlign = 'right';
    ctx.fillText(value, W - PAD - 20, cy);
    ctx.textBaseline = 'top';
    y += boxH + 8;
  };

  const space = (px: number) => {
    y += px;
  };

  const crop = () => {
    const finalH = Math.min(canvas.height, y + PAD);
    const out = document.createElement('canvas');
    out.width = W;
    out.height = finalH;
    out.getContext('2d')!.drawImage(canvas, 0, 0, W, finalH, 0, 0, W, finalH);
    return out;
  };

  return { textLines, section, rule, row, highlightBox, space, crop };
}

export interface RenderShiftReportInput {
  shift: Shift;
  summary: ShiftSummary;
  drawerExpensesByCategory: CategoryAmount[];
  outsideExpenseTotal?: number;
  settings: Pick<Settings, 'shopName' | 'address' | 'phone'>;
}

/** Vẽ ảnh báo cáo chốt ca để gửi cho chủ tiệm. */
export async function renderShiftReport(input: RenderShiftReportInput): Promise<HTMLCanvasElement> {
  const { shift, summary, drawerExpensesByCategory, outsideExpenseTotal = 0, settings } = input;
  const c = createReportCanvas();

  if (settings.shopName) {
    c.textLines(settings.shopName, { px: 24, weight: '600', color: '#44403c' });
    c.space(4);
  }
  c.textLines('BÁO CÁO CHỐT CA', { px: 34, weight: '700', color: '#1c1917' });
  c.space(8);
  c.textLines(`Người trực: ${shift.staffName?.trim() || 'Chưa ghi'}`, { px: 22, color: '#44403c' });
  c.textLines(`Mở ca: ${fmtDateTime(shift.openedAt)}`, { px: 21, color: '#57534e' });
  c.textLines(`Chốt ca: ${shift.closedAt ? fmtDateTime(shift.closedAt) : 'Chưa chốt'}`, { px: 21, color: '#57534e' });
  c.textLines(`Số đơn đã thu: ${fmt(summary.orderCount)} đơn`, { px: 21, color: '#57534e' });

  c.section('TIỀN TRONG KÉT');
  c.row('Tiền đầu ca', vnd(shift.openingCash));
  c.row('Bán tiền mặt', vnd(summary.cashSales));
  if (summary.debtCollected > 0) c.row('Thu nợ', vnd(summary.debtCollected));
  if (summary.cashIn > 0) c.row('Thu thêm', vnd(summary.cashIn));
  c.row('Chi từ két', summary.cashOut > 0 ? `-${vnd(summary.cashOut)}` : vnd(0));
  for (const item of drawerExpensesByCategory) {
    c.row(`• ${item.category}`, `-${vnd(item.amount)}`, {
      px: 21,
      leftColor: '#57534e',
      color: '#57534e',
      indent: 18,
    });
  }
  if (summary.cashRefunds) {
    c.row('Trả lại khách (huỷ đơn ca trước)', `-${vnd(summary.cashRefunds)}`);
  }

  c.rule();
  c.row('Tiền phải có trong két', vnd(summary.expectedCash), { bold: true });
  c.row(
    'Tiền đếm được',
    shift.countedCash !== undefined ? vnd(shift.countedCash) : 'Chưa nhập',
    { bold: true },
  );

  if (shift.countedCash !== undefined) {
    const diff = shift.countedCash - summary.expectedCash;
    if (diff > 0) {
      c.highlightBox('Chênh lệch', `Thừa ${vnd(diff)}`, {
        bg: '#ecfdf5',
        border: '#a7f3d0',
        valueColor: '#047857',
      });
    } else if (diff < 0) {
      c.highlightBox('Chênh lệch', `Thiếu ${vnd(-diff)}`, {
        bg: '#fef2f2',
        border: '#fecaca',
        valueColor: '#dc2626',
      });
    } else {
      c.highlightBox('Chênh lệch', 'Khớp', {
        bg: '#ecfdf5',
        border: '#a7f3d0',
        valueColor: '#047857',
      });
    }
  }

  c.section('CHUYỂN KHOẢN & KHÁC');
  c.row('Bán chuyển khoản', vnd(summary.transferSales));
  if (outsideExpenseTotal > 0) {
    c.row('Chi trả ngoài (không trừ két)', vnd(outsideExpenseTotal), { leftColor: '#57534e', color: '#57534e' });
  }
  if (shift.note) {
    c.space(4);
    c.textLines(`Ghi chú: ${shift.note}`, { px: 21, color: '#44403c' });
  }

  c.space(14);
  c.textLines(`Sổ Bán Hàng · Xuất lúc ${fmtDateTime(Date.now())}`, { px: 18, color: '#78716c' });
  return c.crop();
}

/** Vẽ ảnh báo cáo tháng để gửi cho chủ tiệm. */
export async function renderMonthReport(
  report: MonthReport,
  settings: Pick<Settings, 'shopName' | 'modules'> & Partial<Pick<Settings, 'businessType'>>,
  trainerReport?: TrainerMonthReport | null,
): Promise<HTMLCanvasElement> {
  const { label } = monthRange(report.month);
  const c = createReportCanvas();

  if (settings.shopName) {
    c.textLines(settings.shopName, { px: 24, weight: '600', color: '#44403c' });
    c.space(4);
  }
  c.textLines(`BÁO CÁO THÁNG ${label}`, { px: 34, weight: '700', color: '#1c1917' });
  c.space(6);
  c.textLines(`Số đơn đã thanh toán: ${fmt(report.orderCount)} đơn`, { px: 22, color: '#57534e' });

  c.section('KẾT QUẢ KINH DOANH');
  c.row('Doanh thu', vnd(report.revenue), { bold: true, color: '#047857' });
  c.row('Giá vốn', report.cost > 0 ? `-${vnd(report.cost)}` : vnd(0));
  c.row('Lãi gộp', signedVnd(report.grossProfit), { bold: true });
  c.row('Tổng chi phí', report.totalExpenses > 0 ? `-${vnd(report.totalExpenses)}` : vnd(0));
  if (report.cashIn > 0) c.row('Thu khác', `+${vnd(report.cashIn)}`);

  c.highlightBox('Lãi thực', signedVnd(report.netProfit), {
    bg: report.netProfit >= 0 ? '#ecfdf5' : '#fef2f2',
    border: report.netProfit >= 0 ? '#a7f3d0' : '#fecaca',
    valueColor: report.netProfit >= 0 ? '#047857' : '#dc2626',
  });

  c.section('DOANH THU THEO NHÓM');
  if (report.byCategory.length === 0) {
    c.textLines('Chưa có doanh thu trong tháng này', { px: 22, color: '#78716c' });
  } else {
    for (const cat of report.byCategory) {
      c.row(`${cat.name} (${fmt(cat.qty)})`, vnd(cat.revenue));
    }
  }

  c.section('HÌNH THỨC THU');
  c.row('Tiền mặt', vnd(report.byMethod.cash));
  c.row('Chuyển khoản', vnd(report.byMethod.transfer));
  if (settings.modules.debt || report.byMethod.debt > 0) {
    c.row('Ghi nợ (chưa thu)', vnd(report.byMethod.debt), { leftColor: '#57534e', color: '#57534e' });
  }
  if (settings.modules.debt || report.debtCollected > 0) {
    c.row('Thu nợ cũ', vnd(report.debtCollected));
  }

  c.section('CHI PHÍ THEO LOẠI');
  if (report.expensesByCategory.length === 0) {
    c.textLines('Không có chi phí trong tháng này', { px: 22, color: '#78716c' });
  } else {
    for (const exp of report.expensesByCategory) {
      const labelCat =
        exp.outside === exp.amount
          ? `${exp.category} (trả ngoài)`
          : exp.outside > 0
            ? `${exp.category} (ngoài ${vnd(exp.outside)})`
            : exp.category;
      c.row(labelCat, vnd(exp.amount));
    }
    c.rule();
    c.row('Tổng chi phí', vnd(report.totalExpenses), { bold: true });
    if (report.outsideExpenses > 0 && report.drawerExpenses > 0) {
      c.textLines(`Từ két: ${vnd(report.drawerExpenses)} · Chủ trả ngoài: ${vnd(report.outsideExpenses)}`, {
        px: 20,
        color: '#57534e',
      });
    }
  }

  if (settings.businessType === 'gym' && trainerReport) {
    c.section('TIỀN CÔNG PT');
    const ptRows = trainerReport.trainers.filter((t) => t.sessionCount > 0 || t.paidFee > 0);
    if (ptRows.length === 0) {
      c.textLines('Chưa có buổi PT trong tháng này', { px: 22, color: '#78716c' });
    } else {
      for (const t of ptRows) {
        c.row(`${t.trainer.name} (${fmt(t.sessionCount)} buổi)`, vnd(t.totalFee));
      }
      c.rule();
      c.row('Tổng tiền công PT', vnd(trainerReport.totalFee), { bold: true });
      if (trainerReport.totalPaid > 0) {
        c.textLines(`Đã trả: ${vnd(trainerReport.totalPaid)} · Còn phải trả: ${vnd(trainerReport.totalRemaining)}`, {
          px: 20,
          color: '#57534e',
        });
      }
    }
  }

  c.space(14);
  c.textLines(`Sổ Bán Hàng · Xuất lúc ${fmtDateTime(Date.now())}`, { px: 18, color: '#78716c' });
  return c.crop();
}

export interface RenderHandoverReportInput {
  handover: Handover;
  drawerExpensesByCategory: CategoryAmount[];
  settings: Pick<Settings, 'shopName' | 'address' | 'phone'>;
}

/** Tên file ảnh phiếu chốt sổ dạng chot-so-YYYYMMDD-HHmm.png. */
export function handoverReportFilename(at: number): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const d = new Date(at);
  return `chot-so-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}

/** Vẽ ảnh phiếu chốt sổ giao tiền để nhân viên gửi Zalo cho chủ tiệm. */
export async function renderHandoverReport(input: RenderHandoverReportInput): Promise<HTMLCanvasElement> {
  const { handover, drawerExpensesByCategory, settings } = input;
  const { summary } = handover;
  const c = createReportCanvas();

  if (settings.shopName) {
    c.textLines(settings.shopName, { px: 24, weight: '600', color: '#44403c' });
    c.space(4);
  }
  c.textLines('PHIẾU CHỐT SỔ GIAO TIỀN', { px: 34, weight: '700', color: '#1c1917' });
  c.space(8);
  if (handover.deletedAt) {
    c.textLines('TRẠNG THÁI: ĐÃ HỦY', { px: 22, weight: '700', color: '#dc2626' });
    c.space(4);
  }
  c.textLines(`Người chốt: ${handover.staffName?.trim() || 'Chưa ghi'}`, { px: 22, color: '#44403c' });
  c.textLines(`Từ: ${fmtDateTime(handover.fromAt)}`, { px: 21, color: '#57534e' });
  c.textLines(`Đến: ${fmtDateTime(handover.closedAt)}`, { px: 21, color: '#57534e' });
  c.textLines(`Số ca gom: ${fmt(summary.shiftCount)} ca · ${fmt(summary.orderCount)} đơn`, { px: 21, color: '#57534e' });

  c.section('TIỀN MẶT TRONG KỲ');
  c.row('Tiền mặt bán được', vnd(summary.cashSales));
  c.row('Thu nợ', vnd(summary.debtCollected));
  c.row('Thu khác', vnd(summary.cashIn));
  c.row('Chi từ két', summary.cashOut > 0 ? `-${vnd(summary.cashOut)}` : vnd(0));
  for (const item of drawerExpensesByCategory) {
    c.row(`• ${item.category}`, `-${vnd(item.amount)}`, {
      px: 21,
      leftColor: '#57534e',
      color: '#57534e',
      indent: 18,
    });
  }
  if (summary.cashRefunds > 0) {
    c.row('Hoàn tiền hủy đơn', `-${vnd(summary.cashRefunds)}`);
  }
  const diffText =
    summary.shiftDiff > 0
      ? `Thừa ${vnd(summary.shiftDiff)}`
      : summary.shiftDiff < 0
        ? `Thiếu ${vnd(-summary.shiftDiff)}`
        : 'Khớp';
  const diffColor = summary.shiftDiff > 0 ? '#047857' : summary.shiftDiff < 0 ? '#dc2626' : '#44403c';
  c.row('Chênh lệch khi chốt các ca', diffText, { color: diffColor });

  c.rule();
  c.row('Tiền mặt trong két', vnd(handover.cashOnHand), { bold: true });

  c.highlightBox('Giao chủ', vnd(handover.handedCash), {
    bg: '#ecfdf5',
    border: '#a7f3d0',
    valueColor: '#047857',
  });
  c.highlightBox('Để lại két', vnd(handover.keptCash), {
    bg: '#f5f5f4',
    border: '#d6d3d1',
    valueColor: '#1c1917',
  });

  c.section('ĐỐI CHIẾU & KHÁC');
  c.row('Chuyển khoản (để đối chiếu)', vnd(summary.transferSales));
  if (summary.outsidePaid > 0) {
    c.row('Chủ trả ngoài (không trừ két)', vnd(summary.outsidePaid), { leftColor: '#57534e', color: '#57534e' });
  }
  if (handover.note) {
    c.space(4);
    c.textLines(`Ghi chú: ${handover.note}`, { px: 21, color: '#44403c' });
  }

  c.space(14);
  c.textLines(`Sổ Bán Hàng · Xuất lúc ${fmtDateTime(Date.now())}`, { px: 18, color: '#78716c' });
  return c.crop();
}
