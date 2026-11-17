import type { Order, Settings } from '../db/schema';
import { orderNumber } from '../domain/serving';
import { kitchenLines, type KitchenLine } from '../domain/table';
import { fmtTime } from '../domain/util';
import { createTicketCanvas } from './receipt';

/**
 * Vẽ phiếu báo bếp ra canvas, không in giá tiền.
 */
export async function renderKitchenTicket(
  order: Order,
  lines: KitchenLine[],
  settings: Settings,
): Promise<HTMLCanvasElement> {
  const t = createTicketCanvas(settings.paperWidth);
  const { PAD, center, row, rule } = t;

  center('PHIẾU BẾP', 28, true);
  t.space(4);
  if (order.serving) {
    center(`SỐ ${orderNumber(order)}`, 52, true);
  } else {
    center(order.tableName ?? 'Mang đi', 38, true);
  }
  t.space(4);
  row(`Số: ${order.code}`, fmtTime(order.updatedAt || order.createdAt), 20);
  rule();

  for (const line of lines) {
    const head = line.qty < 0 ? `HỦY ${Math.abs(line.qty)} x ${line.name}` : `${line.qty} x ${line.name}`;
    row(head, '', 30, true);
    if (line.modifiers.length > 0) {
      row(`(${line.modifiers.join(', ')})`, '', 20);
    }
    if (line.note) {
      row(`Ghi chú: ${line.note}`, '', 20);
    }
    t.space(6);
  }

  rule();
  t.space(PAD + 8);
  return t.crop();
}

/** Vẽ phiếu bếp cho cả đơn (dùng lúc thu tiền đơn gọi số). */
export async function renderFullKitchenTicket(order: Order, settings: Settings): Promise<HTMLCanvasElement> {
  return renderKitchenTicket(order, kitchenLines([], order.items), settings);
}
