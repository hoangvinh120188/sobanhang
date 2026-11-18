import { create } from 'zustand';
import type { KitchenClientMsg, KitchenServerMsg, KitchenTicket } from '../../domain/kitchenFeed';
import { toast } from '../../ui/dialogs';
import { readKitchenDevice, useKitchenDevice } from './kitchenDevice';
import { mergeKitchenTicket } from './kitchenView';

export type KitchenClientStatus =
  | 'off'
  | 'connecting'
  | 'online'
  | 'offline'
  | 'expired'
  | 'revoked'
  | 'error';

export type KitchenActionMsg = Extract<KitchenClientMsg, { t: 'claim' | 'unclaim' | 'done' | 'undo' }>;

export interface KitchenClientState {
  status: KitchenClientStatus;
  tickets: KitchenTicket[];
  error: string | null;
}

export const useKitchenClient = create<KitchenClientState>(() => ({
  status: 'off',
  tickets: [],
  error: null,
}));

const BASE_RECONNECT_MS = 1_000;
const MAX_RECONNECT_MS = 30_000;

let activeWs: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;
let generation = 0;
let started = false;
let activeToken: string | null = null;
let listenersBound = false;
let audioCtx: AudioContext | null = null;
const seenIds = new Set<string>();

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

function playNewTicketAlert() {
  try {
    if (typeof navigator !== 'undefined') {
      navigator.vibrate?.(200);
    }
  } catch {
    // Bỏ qua nếu thiết bị không hỗ trợ rung
  }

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
    osc.frequency.setValueAtTime(784, now);
    osc.frequency.setValueAtTime(1046.5, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  } catch {
    // Trình duyệt chưa cho phát âm thanh hoặc không hỗ trợ WebAudio
  }
}

function isTerminalStatus(st: KitchenClientStatus): boolean {
  return st === 'revoked' || st === 'expired' || st === 'error';
}

function handleServerMsg(
  msg: KitchenServerMsg,
  ws: WebSocket,
  seq: number,
): 'revoked' | 'expired' | 'error' | null {
  if (ws !== activeWs || seq !== generation) return null;

  if (msg.t === 'state') {
    attempt = 0;
    for (const t of msg.tickets) {
      seenIds.add(t.id);
    }
    useKitchenClient.setState({ status: 'online', tickets: msg.tickets, error: null });
    return null;
  }

  if (msg.t === 'ticket') {
    const isUnseenNew = msg.ticket.status === 'new' && !seenIds.has(msg.ticket.id);
    seenIds.add(msg.ticket.id);
    useKitchenClient.setState((s) => ({
      tickets: mergeKitchenTicket(s.tickets, msg.ticket),
    }));
    if (isUnseenNew) {
      playNewTicketAlert();
    }
    return null;
  }

  if (msg.t === 'error') {
    if (msg.code === 'revoked' || msg.code === 'expired' || msg.code === 'locked' || msg.code === 'auth') {
      const nextStatus: 'revoked' | 'expired' | 'error' =
        msg.code === 'revoked' ? 'revoked' : msg.code === 'expired' ? 'expired' : 'error';
      clearTimer();
      started = false;
      useKitchenClient.setState({ status: nextStatus, error: msg.msg });
      try {
        ws.close();
      } catch {
        // Bỏ qua
      }
      return nextStatus;
    }
    toast(msg.msg, 'error');
  }

  return null;
}

function scheduleReconnect(seq: number) {
  if (seq !== generation || !started) return;
  clearTimer();
  const delay = Math.min(MAX_RECONNECT_MS, BASE_RECONNECT_MS * 2 ** attempt);
  attempt += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (seq !== generation || !started) return;
    connectAttempt(seq);
  }, delay);
}

function connectAttempt(seq: number) {
  if (seq !== generation || !started) return;
  const device = readKitchenDevice();
  if (!device) {
    stopKitchenClient();
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useKitchenClient.setState({ status: 'offline', error: null });
    return;
  }
  if (typeof WebSocket === 'undefined' || typeof location === 'undefined') return;
  if (activeWs && (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING)) {
    return;
  }

  clearTimer();
  useKitchenClient.setState({ status: 'connecting', error: null });

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/api/kitchen/ws`, ['sbh', `k.${device.token}`]);
  activeWs = ws;
  let fatalStatus: 'revoked' | 'expired' | 'error' | null = null;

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
    if (seq !== generation || !started) return;
    if (fatalStatus || ev.code === 4001) {
      const st: KitchenClientStatus =
        fatalStatus ??
        (ev.reason === 'revoked' ? 'revoked' : ev.reason === 'expired' ? 'expired' : 'error');
      clearTimer();
      started = false;
      useKitchenClient.setState((cur) => ({
        status: st,
        error:
          cur.error ??
          (st === 'revoked'
            ? 'Máy này đã bị gỡ khỏi tiệm'
            : st === 'expired'
              ? 'Tiệm đã hết hạn gói đám mây. Báo chủ tiệm gia hạn.'
              : 'Phiên kết nối không hợp lệ'),
      }));
      return;
    }
    useKitchenClient.setState({ status: 'offline', error: null });
    scheduleReconnect(seq);
  };
}

function bindListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('online', () => {
    if (!started) return;
    const st = useKitchenClient.getState().status;
    if (isTerminalStatus(st)) return;
    attempt = 0;
    clearTimer();
    connectAttempt(generation);
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !started) return;
      const st = useKitchenClient.getState().status;
      if (isTerminalStatus(st)) return;
      if (activeWs && activeWs.readyState === WebSocket.OPEN && st === 'online') return;
      attempt = 0;
      clearTimer();
      connectAttempt(generation);
    });
  }
}

useKitchenDevice.subscribe((state) => {
  if (!state.device) {
    stopKitchenClient();
  }
});

/** Ngắt kết nối máy làm món và dọn trạng thái về 'off'. */
export function stopKitchenClient(): void {
  generation += 1;
  started = false;
  activeToken = null;
  attempt = 0;
  clearTimer();
  closeSocket();
  seenIds.clear();
  useKitchenClient.setState({ status: 'off', tickets: [], error: null });
}

/** Kết nối WebSocket cho máy làm món hiện tại và tự nối lại khi mất mạng. */
export function startKitchenClient(): void {
  bindListeners();
  const device = readKitchenDevice();
  if (!device) {
    stopKitchenClient();
    return;
  }

  if (activeToken !== device.token) {
    closeSocket();
    seenIds.clear();
    activeToken = device.token;
    useKitchenClient.setState({ status: 'off', tickets: [], error: null });
  }

  const seq = ++generation;
  started = true;
  attempt = 0;
  clearTimer();

  if (activeWs && (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING)) {
    return;
  }

  connectAttempt(seq);
}

/** Gửi thao tác của người làm (nhận/bỏ/xong/làm lại); mất mạng thì báo ngay, không xếp hàng chờ. */
export function kitchenAct(msg: KitchenActionMsg): boolean {
  const ws = activeWs;
  if (!ws || ws.readyState !== WebSocket.OPEN || useKitchenClient.getState().status !== 'online') {
    toast('Mất mạng, chưa gửi được', 'error');
    return false;
  }
  try {
    ws.send(JSON.stringify(msg));
    return true;
  } catch {
    toast('Mất mạng, chưa gửi được', 'error');
    return false;
  }
}
