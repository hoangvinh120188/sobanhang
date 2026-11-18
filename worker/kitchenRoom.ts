/* Durable Object phòng bếp của mỗi tiệm: giữ phiếu trong 24 giờ, phát trạng thái qua WebSocket Hibernation. */
import { DurableObject } from 'cloudflare:workers';

export interface KitchenLine {
  name: string;
  qty: number;
  modifiers: string[];
  note?: string;
}

export interface KitchenTicket {
  id: string;
  orderId: string;
  code: string;
  label: string;
  lines: KitchenLine[];
  createdAt: number;
  status: 'new' | 'doing' | 'done' | 'cancelled';
  doingById?: string;
  doingBy?: string;
  doneAt?: number;
  doneBy?: string;
}

export type KitchenTicketInput = Omit<
  KitchenTicket,
  'status' | 'doingById' | 'doingBy' | 'doneAt' | 'doneBy'
>;

export type KitchenActor = {
  role: 'main' | 'kitchen';
  deviceId: string;
  name: string;
};

export type KitchenClientMsg =
  | { t: 'add'; ticket: KitchenTicketInput }
  | { t: 'cancelOrder'; orderId: string }
  | { t: 'served'; orderId: string }
  | { t: 'claim'; id: string }
  | { t: 'unclaim'; id: string }
  | { t: 'done'; id: string }
  | { t: 'undo'; id: string };

export type KitchenServerMsg =
  | { t: 'state'; tickets: KitchenTicket[]; now: number }
  | { t: 'ticket'; ticket: KitchenTicket }
  | { t: 'error'; code: string; msg: string };

export interface ApplyKitchenResult {
  tickets: KitchenTicket[];
  changed?: KitchenTicket[];
  error?: string;
}

const TICKET_TTL_MS = 24 * 3600 * 1000;
const MAX_TICKETS = 300;
const UNDO_MS = 10 * 60 * 1000;
const MAX_LINES = 50;
const MAX_TEXT = 200;
const MAX_ID = 200;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const nonEmptyId = (v: unknown): string | null =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_ID ? v : null;

const clampText = (s: string): string => s.slice(0, MAX_TEXT);

function decodeHeaderText(raw: string | null): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).slice(0, MAX_TEXT);
  } catch {
    return raw.slice(0, MAX_TEXT);
  }
}

function parseLine(raw: unknown): KitchenLine | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) return null;
  if (typeof raw.qty !== 'number' || !Number.isInteger(raw.qty) || raw.qty === 0) return null;
  if (!Array.isArray(raw.modifiers) || !raw.modifiers.every((m) => typeof m === 'string')) return null;
  if (raw.note !== undefined && typeof raw.note !== 'string') return null;

  const line: KitchenLine = {
    name: clampText(raw.name),
    qty: raw.qty,
    modifiers: raw.modifiers.map(clampText),
  };
  if (raw.note !== undefined) line.note = clampText(raw.note);
  return line;
}

function parseTicketInput(raw: unknown): KitchenTicketInput | null {
  if (!isRecord(raw)) return null;
  const id = nonEmptyId(raw.id);
  const orderId = nonEmptyId(raw.orderId);
  if (!id || !orderId) return null;
  if (typeof raw.code !== 'string' || typeof raw.label !== 'string') return null;
  if (typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt)) return null;
  if (!Array.isArray(raw.lines) || raw.lines.length < 1 || raw.lines.length > MAX_LINES) return null;

  const lines: KitchenLine[] = [];
  for (const item of raw.lines) {
    const parsed = parseLine(item);
    if (!parsed) return null;
    lines.push(parsed);
  }

  return {
    id,
    orderId,
    code: clampText(raw.code),
    label: clampText(raw.label),
    lines,
    createdAt: raw.createdAt,
  };
}

function pruneTickets(tickets: KitchenTicket[], now: number): KitchenTicket[] {
  const kept = tickets.filter((t) => now - t.createdAt <= TICKET_TTL_MS);
  return kept.length > MAX_TICKETS ? kept.slice(-MAX_TICKETS) : kept;
}

function withoutDoing(t: KitchenTicket): KitchenTicket {
  const { doingById: _a, doingBy: _b, ...rest } = t;
  return rest;
}

function withoutDone(t: KitchenTicket): KitchenTicket {
  const { doneAt: _a, doneBy: _b, ...rest } = t;
  return rest;
}

function fail(tickets: KitchenTicket[], error: string): ApplyKitchenResult {
  return { tickets: tickets.slice(), error };
}

function applyOrderAction(
  tickets: KitchenTicket[],
  orderId: string,
  action: 'cancelOrder' | 'served',
  now: number,
): ApplyKitchenResult {
  const base = pruneTickets(tickets, now);
  const changed: KitchenTicket[] = [];
  const next = base.map((t) => {
    if (t.orderId !== orderId || (t.status !== 'new' && t.status !== 'doing')) return t;
    const updated: KitchenTicket =
      action === 'cancelOrder'
        ? { ...withoutDoing(t), status: 'cancelled' }
        : { ...withoutDoing(t), status: 'done', doneAt: now, doneBy: 'Máy bán hàng' };
    changed.push(updated);
    return updated;
  });
  return { tickets: next, changed };
}

function applyTicketAction(
  tickets: KitchenTicket[],
  id: string,
  action: 'claim' | 'unclaim' | 'done' | 'undo',
  actor: KitchenActor,
  now: number,
): ApplyKitchenResult {
  const base = pruneTickets(tickets, now);
  const idx = base.findIndex((t) => t.id === id);
  if (idx === -1) return fail(tickets, 'Không tìm thấy phiếu');

  const cur = base[idx];
  const actorName = clampText(actor.name);
  let updated: KitchenTicket;

  if (action === 'claim') {
    if (cur.status === 'new') {
      updated = { ...withoutDone(cur), status: 'doing', doingById: actor.deviceId, doingBy: actorName };
    } else if (cur.status === 'doing') {
      if (cur.doingById === actor.deviceId) return { tickets: base, changed: [] };
      return fail(tickets, `${cur.doingBy || 'Người khác'} đang làm`);
    } else if (cur.status === 'done') {
      return fail(tickets, 'Phiếu đã làm xong');
    } else {
      return fail(tickets, 'Phiếu đã bị huỷ');
    }
  } else if (action === 'unclaim') {
    if (cur.status !== 'doing') return fail(tickets, 'Phiếu chưa được nhận làm');
    if (cur.doingById !== actor.deviceId) return fail(tickets, `${cur.doingBy || 'Người khác'} đang làm`);
    updated = { ...withoutDoing(cur), status: 'new' };
  } else if (action === 'done') {
    if (cur.status === 'cancelled') return fail(tickets, 'Phiếu đã bị huỷ');
    if (cur.status === 'done') return fail(tickets, 'Phiếu đã làm xong');
    if (cur.status === 'doing' && cur.doingById !== actor.deviceId) {
      return fail(tickets, `${cur.doingBy || 'Người khác'} đang làm`);
    }
    updated = { ...withoutDoing(cur), status: 'done', doneAt: now, doneBy: actorName };
  } else {
    if (cur.status !== 'done') return fail(tickets, 'Phiếu chưa ở trạng thái đã xong');
    if (typeof cur.doneAt !== 'number' || now - cur.doneAt > UNDO_MS) {
      return fail(tickets, 'Đã quá 10 phút, không thể làm lại');
    }
    updated = { ...withoutDone(cur), status: 'doing', doingById: actor.deviceId, doingBy: actorName };
  }

  const next = base.slice();
  next[idx] = updated;
  return { tickets: next, changed: [updated] };
}

/** Hàm thuần áp dụng tin nhắn từ máy bán hàng hoặc máy làm món lên danh sách phiếu. */
export function applyKitchen(
  tickets: KitchenTicket[],
  msg: unknown,
  actor: KitchenActor,
  now: number,
): ApplyKitchenResult {
  if (!isRecord(msg) || typeof msg.t !== 'string') {
    return fail(tickets, 'Tin nhắn không hợp lệ');
  }

  if (msg.t === 'add') {
    const input = parseTicketInput(msg.ticket);
    if (!input) return fail(tickets, 'Phiếu không hợp lệ');
    if (actor.role !== 'main') return fail(tickets, 'Chỉ máy bán hàng mới được gửi phiếu');

    const base = pruneTickets(tickets, now);
    if (base.some((t) => t.id === input.id)) return { tickets: base, changed: [] };
    if (now - input.createdAt > TICKET_TTL_MS) return { tickets: base, changed: [] };

    const created: KitchenTicket = { ...input, status: 'new' };
    return { tickets: pruneTickets([...base, created], now), changed: [created] };
  }

  if (msg.t === 'cancelOrder' || msg.t === 'served') {
    const orderId = nonEmptyId(msg.orderId);
    if (!orderId) return fail(tickets, 'Thiếu mã đơn hàng');
    if (actor.role !== 'main') return fail(tickets, 'Chỉ máy bán hàng mới được thực hiện thao tác này');
    return applyOrderAction(tickets, orderId, msg.t, now);
  }

  if (msg.t === 'claim' || msg.t === 'unclaim' || msg.t === 'done' || msg.t === 'undo') {
    const id = nonEmptyId(msg.id);
    if (!id) return fail(tickets, 'Thiếu mã phiếu');
    if (actor.role !== 'kitchen') return fail(tickets, 'Chỉ máy làm món mới được thực hiện thao tác này');
    return applyTicketAction(tickets, id, msg.t, actor, now);
  }

  return fail(tickets, 'Loại tin nhắn không hỗ trợ');
}

export class KitchenRoom extends DurableObject<unknown> {
  private tickets: KitchenTicket[] | null = null;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      const stored = await this.ctx.storage.get<KitchenTicket[]>('tickets');
      this.tickets = Array.isArray(stored) ? stored : [];
    });
  }

  private async getTickets(): Promise<KitchenTicket[]> {
    if (!this.tickets) {
      const stored = await this.ctx.storage.get<KitchenTicket[]>('tickets');
      this.tickets = Array.isArray(stored) ? stored : [];
    }
    return this.tickets;
  }

  private send(ws: WebSocket, msg: KitchenServerMsg): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket đang đóng; webSocketClose/webSocketError sẽ dọn.
    }
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/kick') {
      const deviceId = url.searchParams.get('device') ?? '';
      if (deviceId) {
        for (const ws of this.ctx.getWebSockets()) {
          const actor = ws.deserializeAttachment() as KitchenActor | null;
          if (actor?.deviceId === deviceId) {
            try {
              ws.close(4001, 'revoked');
            } catch {
              // Bỏ qua lỗi khi socket đã đóng sẵn
            }
          }
        }
      }
      return new Response('ok');
    }

    if ((req.headers.get('upgrade') ?? '').toLowerCase() !== 'websocket') {
      return new Response('Upgrade Required', { status: 426 });
    }

    const role = req.headers.get('x-kitchen-role');
    const deviceId = req.headers.get('x-kitchen-device') ?? '';
    const name = decodeHeaderText(req.headers.get('x-kitchen-name'));
    if ((role !== 'main' && role !== 'kitchen') || !deviceId) {
      return new Response('Forbidden', { status: 403 });
    }

    const actor: KitchenActor = { role, deviceId, name };
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(actor);

    const now = Date.now();
    const raw = await this.getTickets();
    const tickets = pruneTickets(raw, now);
    if (tickets.length !== raw.length) {
      this.tickets = tickets;
      await this.ctx.storage.put('tickets', tickets);
    }

    this.send(server, { t: 'state', tickets, now });
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': 'sbh' },
    });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') {
      this.send(ws, { t: 'error', code: 'bad_msg', msg: 'Tin nhắn không hợp lệ' });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(message);
    } catch {
      this.send(ws, { t: 'error', code: 'bad_msg', msg: 'Dữ liệu không đúng định dạng JSON' });
      return;
    }

    const actor = ws.deserializeAttachment() as KitchenActor | null;
    if (!actor || (actor.role !== 'main' && actor.role !== 'kitchen') || !actor.deviceId) {
      this.send(ws, { t: 'error', code: 'auth', msg: 'Phiên kết nối không hợp lệ' });
      try {
        ws.close(4001, 'auth');
      } catch {
        // Bỏ qua
      }
      return;
    }

    const now = Date.now();
    const current = await this.getTickets();
    const res = applyKitchen(current, parsed, actor, now);
    if (res.error) {
      this.send(ws, { t: 'error', code: 'rejected', msg: res.error });
      return;
    }

    this.tickets = res.tickets;
    await this.ctx.storage.put('tickets', res.tickets);

    for (const ticket of res.changed ?? []) {
      for (const sock of this.ctx.getWebSockets()) {
        this.send(sock, { t: 'ticket', ticket });
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Đóng gọn, không ném lỗi
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Đóng gọn, không ném lỗi
    }
  }
}
