import { create } from 'zustand';
import { db } from '../db/schema';
import {
  ordersToServe,
  pruneOutbox,
  pushOutbox,
  type KitchenMainMsg,
  type KitchenOutboxItem,
  type KitchenServerMsg,
  type KitchenTicket,
} from '../domain/kitchenFeed';
import { markServed } from '../domain/serving';
import { toast } from '../ui/dialogs';
import { getSessionToken, hasSession, refreshMe, useCloud } from './api';

export type KitchenLinkStatus = 'off' | 'connecting' | 'online' | 'offline' | 'expired' | 'error';

export interface KitchenLinkState {
  status: KitchenLinkStatus;
  tickets: KitchenTicket[];
}

export const KITCHEN_OUTBOX_KEY = 'sbh.kitchenOutbox';

export const useKitchenLink = create<KitchenLinkState>(() => ({
  status: 'off',
  tickets: [],
}));

const MAX_RECONNECT_MS = 30_000;
const BASE_RECONNECT_MS = 1_000;
const MAX_LOCAL_TICKETS = 300;

let enabled = false;
let activeWs: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;
let generation = 0;
let listenersBound = false;
let audioCtx: AudioContext | null = null;

function clearTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeSocket() {
  const ws = activeWs;
  activeWs = null;
  if (ws) {
    try {
      ws.close();
    } catch {
      // Bỏ qua khi socket đã đóng sẵn
    }
  }
}

function isOutboxItem(v: unknown): v is KitchenOutboxItem {
  if (!v || typeof v !== 'object') return false;
  const x = v as Record<string, unknown>;
  if (typeof x.at !== 'number' || !Number.isFinite(x.at)) return false;
  if (!x.msg || typeof x.msg !== 'object') return false;
  const t = (x.msg as Record<string, unknown>).t;
  return t === 'add' || t === 'cancelOrder' || t === 'served';
}

function readOutbox(): KitchenOutboxItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(KITCHEN_OUTBOX_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneOutbox(parsed.filter(isOutboxItem), Date.now());
  } catch {
    return [];
  }
}

function writeOutbox(items: KitchenOutboxItem[]) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (items.length === 0) localStorage.removeItem(KITCHEN_OUTBOX_KEY);
    else localStorage.setItem(KITCHEN_OUTBOX_KEY, JSON.stringify(items));
  } catch {
    // Chế độ riêng tư hoặc đầy bộ nhớ: bỏ qua
  }
}

function clearOutbox() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(KITCHEN_OUTBOX_KEY);
  } catch {
    // Bỏ qua
  }
}

function flushOutbox() {
  const ws = activeWs;
  if (!ws || ws.readyState !== WebSocket.OPEN || useKitchenLink.getState().status !== 'online') return;
  const queue = readOutbox();
  if (queue.length === 0) return;

  let sent = 0;
  for (let i = 0; i < queue.length; i++) {
    if (activeWs !== ws || ws.readyState !== WebSocket.OPEN) break;
    try {
      ws.send(JSON.stringify(queue[i].msg));
      sent = i + 1;
    } catch {
      break;
    }
  }
  if (sent > 0) writeOutbox(queue.slice(sent));
}

function playTing() {
  try {
    if (typeof window === 'undefined') return;
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => undefined);
    }
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  } catch {
    // Trình duyệt chưa cho phát âm thanh hoặc không hỗ trợ WebAudio
  }
}

function notifyTicketDone(ticket: KitchenTicket, allDone: boolean) {
  playTing();
  try {
    navigator.vibrate?.(200);
  } catch {
    // Bỏ qua nếu thiết bị không hỗ trợ rung
  }
  const text = ticket.label.startsWith('Số ')
    ? allDone
      ? `${ticket.label} đã xong`
      : `${ticket.label} xong món`
    : `${ticket.label} xong món`;
  toast(text);
}

async function markWaitingOrderServed(orderId: string) {
  try {
    const order = await db.orders.get(orderId);
    if (order && order.status === 'paid' && order.serving === 'waiting') {
      await markServed(orderId);
    }
  } catch {
    // Bỏ qua lỗi cập nhật đơn chờ (vd đơn vừa huỷ hoặc đã giao)
  }
}

function handleServerMsg(msg: KitchenServerMsg, ws: WebSocket, seq: number): 'expired' | 'error' | null {
  if (ws !== activeWs || seq !== generation) return null;

  if (msg.t === 'state') {
    attempt = 0;
    const prev = useKitchenLink.getState().tickets;
    const prevDoneIds = new Set(prev.filter((t) => t.status === 'done').map((t) => t.id));
    const newlyDone = msg.tickets.filter((t) => t.status === 'done' && !prevDoneIds.has(t.id));
    useKitchenLink.setState({ status: 'online', tickets: msg.tickets });
    flushOutbox();
    for (const orderId of ordersToServe(msg.tickets, newlyDone)) {
      void markWaitingOrderServed(orderId);
    }
    return null;
  }

  if (msg.t === 'ticket') {
    const prev = useKitchenLink.getState().tickets;
    const existing = prev.find((t) => t.id === msg.ticket.id);
    const next = existing
      ? prev.map((t) => (t.id === msg.ticket.id ? msg.ticket : t))
      : [...prev, msg.ticket].slice(-MAX_LOCAL_TICKETS);
    useKitchenLink.setState({ tickets: next });

    if (msg.ticket.status === 'done' && existing?.status !== 'done') {
      const serveIds = ordersToServe(next, [msg.ticket]);
      for (const orderId of serveIds) {
        void markWaitingOrderServed(orderId);
      }
      if (msg.ticket.doneBy !== 'Máy bán hàng') {
        notifyTicketDone(msg.ticket, serveIds.includes(msg.ticket.orderId));
      }
    }
    return null;
  }

  if (msg.t === 'error') {
    if (msg.code === 'expired' || msg.code === 'locked' || msg.code === 'auth' || msg.code === 'revoked') {
      const nextStatus: 'expired' | 'error' = msg.code === 'expired' ? 'expired' : 'error';
      clearTimer();
      useKitchenLink.setState({ status: nextStatus });
      try {
        ws.close();
      } catch {
        // Bỏ qua
      }
      return nextStatus;
    }
    console.warn('Màn hình làm món từ chối tin:', msg.code, msg.msg);
  }
  return null;
}

function scheduleReconnect(seq: number) {
  if (seq !== generation || !enabled) return;
  clearTimer();
  const delay = Math.min(MAX_RECONNECT_MS, BASE_RECONNECT_MS * 2 ** attempt);
  attempt += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (seq !== generation || !enabled) return;
    if (!useCloud.getState().me) {
      void startKitchenLink();
    } else {
      connectAttempt(seq);
    }
  }, delay);
}

function connectAttempt(seq: number) {
  if (seq !== generation || !enabled) return;
  const token = getSessionToken();
  if (!token) {
    stopKitchenLink();
    return;
  }
  const me = useCloud.getState().me;
  if (me && !me.active) {
    clearTimer();
    closeSocket();
    useKitchenLink.setState({ status: 'expired' });
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useKitchenLink.setState({ status: 'offline' });
    return;
  }
  if (typeof WebSocket === 'undefined' || typeof location === 'undefined') return;
  if (activeWs && (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING)) return;

  clearTimer();
  useKitchenLink.setState({ status: 'connecting' });

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/api/kitchen/ws`, ['sbh', `m.${token}`]);
  activeWs = ws;
  let fatalStatus: 'expired' | 'error' | null = null;

  ws.onmessage = (ev) => {
    if (typeof ev.data !== 'string') return;
    try {
      const parsed = JSON.parse(ev.data) as KitchenServerMsg;
      if (!parsed || typeof parsed !== 'object' || typeof parsed.t !== 'string') return;
      const fatal = handleServerMsg(parsed, ws, seq);
      if (fatal) fatalStatus = fatal;
    } catch {
      // Bỏ qua tin JSON lỗi từ mạng
    }
  };

  ws.onclose = (ev) => {
    if (ws !== activeWs) return;
    activeWs = null;
    if (seq !== generation || !enabled) return;
    if (fatalStatus || ev.code === 4001) {
      const st = fatalStatus ?? (ev.reason === 'expired' ? 'expired' : 'error');
      clearTimer();
      useKitchenLink.setState({ status: st });
      return;
    }
    useKitchenLink.setState({ status: 'offline' });
    scheduleReconnect(seq);
  };
}

function bindListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('online', () => {
    if (!enabled) return;
    const st = useKitchenLink.getState().status;
    if (st === 'expired' || st === 'error') return;
    attempt = 0;
    clearTimer();
    void startKitchenLink();
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !enabled) return;
      const st = useKitchenLink.getState().status;
      if (st === 'expired' || st === 'error') return;
      if (activeWs && activeWs.readyState === WebSocket.OPEN && st === 'online') {
        flushOutbox();
        return;
      }
      attempt = 0;
      clearTimer();
      void startKitchenLink();
    });
  }
}

useCloud.subscribe((state, prev) => {
  if (prev.session && !state.session) {
    stopKitchenLink(!state.signedIn);
    return;
  }
  if (state.session && state.me && !state.me.active && enabled) {
    generation += 1;
    clearTimer();
    closeSocket();
    useKitchenLink.setState({ status: 'expired' });
    return;
  }
  if (state.session && state.me?.active && (!prev.me?.active || !prev.session)) {
    void startKitchenLink();
  }
});

/** Ngắt kết nối phòng làm món và dọn trạng thái về 'off'. */
export function stopKitchenLink(clearQueue = false) {
  generation += 1;
  enabled = false;
  attempt = 0;
  clearTimer();
  closeSocket();
  if (clearQueue) clearOutbox();
  useKitchenLink.setState({ status: 'off', tickets: [] });
}

/** Khởi động hoặc đồng bộ kết nối phòng làm món theo cài đặt, phiên đăng nhập và gói hiện tại. */
export async function startKitchenLink(): Promise<void> {
  bindListeners();
  const seq = ++generation;

  if (!hasSession()) {
    stopKitchenLink();
    return;
  }

  let kitchenOn = false;
  try {
    kitchenOn = !!(await db.settings.get('main'))?.kitchenScreen;
  } catch {
    kitchenOn = false;
  }
  if (seq !== generation) return;

  if (!kitchenOn) {
    stopKitchenLink();
    return;
  }

  enabled = true;

  if (activeWs && (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING)) {
    if (activeWs.readyState === WebSocket.OPEN && useKitchenLink.getState().status === 'online') {
      flushOutbox();
    }
    return;
  }

  let me = useCloud.getState().me;
  if (!me) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      useKitchenLink.setState({ status: 'offline' });
      return;
    }
    useKitchenLink.setState({ status: 'connecting' });
    me = await refreshMe();
    if (seq !== generation) return;
    if (!hasSession()) {
      stopKitchenLink();
      return;
    }
  }

  if (!me) {
    useKitchenLink.setState({ status: 'offline' });
    scheduleReconnect(seq);
    return;
  }

  if (!me.active) {
    clearTimer();
    closeSocket();
    useKitchenLink.setState({ status: 'expired' });
    return;
  }

  connectAttempt(seq);
}

/** Đưa tin nhắn vào hàng chờ localStorage và gửi ngay nếu đang nối phòng. */
export function kitchenSend(msg: KitchenMainMsg): void {
  if (!enabled || !hasSession()) return;
  const st = useKitchenLink.getState().status;
  if (st === 'expired' || st === 'error') return;
  const next = pushOutbox(readOutbox(), msg, Date.now());
  writeOutbox(next);
  flushOutbox();
}
