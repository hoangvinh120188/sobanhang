import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { KitchenTicket } from '../../domain/kitchenFeed';
import { confirmDialog } from '../../ui/dialogs';
import { Empty } from '../../ui/inputs';
import { kitchenAct, startKitchenClient, stopKitchenClient, useKitchenClient } from './kitchenClient';
import { clearKitchenDevice, useKitchenDevice } from './kitchenDevice';
import { canUndoTicket, formatMinutesAgo, splitTickets } from './kitchenView';

type WakeLockSentinelLike = { release: () => Promise<void> };
type NavigatorWithWakeLock = Navigator & {
  wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
};

export function KitchenPage() {
  const navigate = useNavigate();
  const device = useKitchenDevice((s) => s.device);
  const { status, tickets, error } = useKitchenClient();

  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!device) return;
    startKitchenClient();
    return () => {
      stopKitchenClient();
    };
  }, [device?.token]);

  useEffect(() => {
    if (status === 'offline') {
      setWasOffline(true);
    } else if (status === 'online' || status === 'off') {
      setWasOffline(false);
    }
  }, [status]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    let active = true;

    const requestLock = () => {
      if (!active || typeof navigator === 'undefined') return;
      const wl = (navigator as NavigatorWithWakeLock).wakeLock;
      if (!wl) return;
      wl.request('screen')
        .then((s) => {
          if (!active) {
            void s.release().catch(() => undefined);
            return;
          }
          sentinel = s;
        })
        .catch(() => undefined);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    requestLock();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);

  const { todo, todoCount, done } = useMemo(() => splitTickets(tickets, dismissedIds), [tickets, dismissedIds]);

  if (!device) return null;

  const exitKitchen = async () => {
    const ok = await confirmDialog({
      title: 'Thoát chế độ làm món?',
      message: 'Máy này sẽ ngắt khỏi tiệm. Muốn dùng lại cần quét mã mới.',
      okText: 'Thoát',
      danger: true,
    });
    if (!ok) return;
    stopKitchenClient();
    clearKitchenDevice();
    navigate('/', { replace: true });
  };

  const rejoinWithNewCode = () => {
    stopKitchenClient();
    clearKitchenDevice();
    navigate('/lam-mon/vao', { replace: true });
  };

  const dismissCancelled = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  if (status === 'expired') {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-stone-100 px-4 py-8 text-stone-900">
        <div className="card w-full max-w-sm p-6 text-center">
          <h1 className="text-xl font-semibold text-stone-900">Hết hạn gói đám mây</h1>
          <p className="mt-3 text-base text-stone-700">Tiệm đã hết hạn gói đám mây. Báo chủ tiệm gia hạn.</p>
          <div className="mt-6 flex flex-col gap-2">
            <button type="button" className="btn-primary w-full" onClick={() => startKitchenClient()}>
              Thử nối lại
            </button>
            <button type="button" className="btn-secondary w-full" onClick={() => void exitKitchen()}>
              Thoát
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'revoked') {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-stone-100 px-4 py-8 text-stone-900">
        <div className="card w-full max-w-sm p-6 text-center">
          <h1 className="text-xl font-semibold text-stone-900">Máy đã bị gỡ</h1>
          <p className="mt-3 text-base text-stone-700">Máy này đã bị gỡ khỏi tiệm</p>
          <button type="button" className="btn-primary mt-6 w-full" onClick={rejoinWithNewCode}>
            Vào lại bằng mã mới
          </button>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-stone-100 px-4 py-8 text-stone-900">
        <div className="card w-full max-w-sm p-6 text-center">
          <h1 className="text-xl font-semibold text-stone-900">Không kết nối được</h1>
          <p className="mt-3 text-base text-stone-700">{error || 'Phiên kết nối không hợp lệ'}</p>
          <div className="mt-6 flex flex-col gap-2">
            <button type="button" className="btn-primary w-full" onClick={rejoinWithNewCode}>
              Vào lại bằng mã mới
            </button>
            <button type="button" className="btn-secondary w-full" onClick={() => startKitchenClient()}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  const dotCls =
    status === 'online' ? 'bg-emerald-600' : status === 'connecting' ? 'bg-amber-500' : 'bg-stone-400';
  const statusText = status === 'online' ? 'Đã nối' : status === 'connecting' ? 'Đang nối…' : 'Mất nối';
  const showOfflineBanner = status === 'offline' || (wasOffline && status === 'connecting');
  const visibleTickets = tab === 'todo' ? todo : done;

  return (
    <div className="flex h-full flex-col overflow-x-hidden bg-stone-100 text-stone-900">
      <header className="shrink-0 border-b border-stone-200 bg-white">
        <div className="flex min-h-14 items-center justify-between gap-2 px-4 py-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-semibold text-stone-900">
              {device.shopName || 'Màn hình làm món'}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-stone-600">
              <span className="truncate font-medium text-stone-800">{device.name}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-stone-700">
                <span aria-hidden className={`h-2 w-2 rounded-full ${dotCls}`} />
                <span>{statusText}</span>
              </span>
            </div>
          </div>
          <button type="button" className="btn-ghost shrink-0 px-3 text-sm" onClick={() => void exitKitchen()}>
            Thoát
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 px-4 pb-3">
          <button
            type="button"
            className={`min-h-11 rounded-xl px-3 text-base font-semibold transition-colors duration-150 ${
              tab === 'todo'
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
            onClick={() => setTab('todo')}
          >
            Cần làm ({todoCount})
          </button>
          <button
            type="button"
            className={`min-h-11 rounded-xl px-3 text-base font-semibold transition-colors duration-150 ${
              tab === 'done'
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
            onClick={() => setTab('done')}
          >
            Đã xong
          </button>
        </div>
      </header>

      {showOfflineBanner && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900">
          Mất mạng, đang nối lại…
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
        {visibleTickets.length === 0 ? (
          <Empty>{tab === 'todo' ? 'Chưa có phiếu nào cần làm.' : 'Chưa có phiếu nào đã xong.'}</Empty>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {visibleTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                deviceId={device.deviceId}
                now={now}
                onDismiss={dismissCancelled}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function TicketCard({
  ticket,
  deviceId,
  now,
  onDismiss,
}: {
  ticket: KitchenTicket;
  deviceId: string;
  now: number;
  onDismiss: (id: string) => void;
}) {
  const isCancelled = ticket.status === 'cancelled';
  const isMine = ticket.status === 'doing' && ticket.doingById === deviceId;
  const isOtherDoing = ticket.status === 'doing' && ticket.doingById !== deviceId;

  return (
    <article
      className={`card flex min-w-0 flex-col justify-between gap-4 p-4 ${
        isCancelled ? 'opacity-65' : isMine ? 'border-brand-600 ring-2 ring-brand-100' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-2xl leading-tight font-bold break-words text-stone-900">{ticket.label}</h2>
            {ticket.code && <div className="mt-0.5 text-xs text-stone-500 tabular-nums">#{ticket.code}</div>}
          </div>
          <div className="shrink-0 text-right">
            <span className="text-sm font-medium text-stone-600 tabular-nums">
              {formatMinutesAgo(ticket.createdAt, now)}
            </span>
            {isCancelled && (
              <div className="mt-1 rounded-lg bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                Khách huỷ
              </div>
            )}
          </div>
        </div>

        <ul className="mt-3 flex flex-col gap-2.5 border-t border-stone-100 pt-3">
          {ticket.lines.map((line, idx) => {
            const isCancelLine = line.qty < 0;
            const qty = Math.abs(line.qty);
            return (
              <li key={idx} className="min-w-0">
                <div
                  className={`text-xl leading-snug font-semibold break-words ${
                    isCancelLine ? 'text-red-600 line-through' : 'text-stone-900'
                  }`}
                >
                  {isCancelLine ? `Huỷ ${qty} x ${line.name}` : `${qty} x ${line.name}`}
                </div>
                {line.modifiers.length > 0 && (
                  <div
                    className={`mt-0.5 text-sm break-words ${
                      isCancelLine ? 'text-red-500 line-through' : 'text-stone-600'
                    }`}
                  >
                    {line.modifiers.join(', ')}
                  </div>
                )}
                {line.note && (
                  <div className="mt-1 inline-block max-w-full rounded-lg bg-amber-100 px-2.5 py-1 text-sm font-medium break-words text-amber-900">
                    {line.note}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="min-w-0">
        {ticket.status === 'new' && (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary flex-1"
              onClick={() => kitchenAct({ t: 'claim', id: ticket.id })}
            >
              Tôi làm
            </button>
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={() => kitchenAct({ t: 'done', id: ticket.id })}
            >
              Xong
            </button>
          </div>
        )}

        {isMine && (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-primary flex-[2]"
              onClick={() => kitchenAct({ t: 'done', id: ticket.id })}
            >
              Xong
            </button>
            <button
              type="button"
              className="btn-secondary flex-1"
              onClick={() => kitchenAct({ t: 'unclaim', id: ticket.id })}
            >
              Bỏ
            </button>
          </div>
        )}

        {isOtherDoing && (
          <div className="rounded-xl bg-stone-100 px-3 py-3 text-center text-sm font-medium text-stone-700">
            {ticket.doingBy || 'Người khác'} đang làm
          </div>
        )}

        {ticket.status === 'done' && (
          <div className="flex flex-col gap-2">
            <div className="text-xs text-stone-500">
              {ticket.doneBy ? `${ticket.doneBy} xong` : 'Đã xong'}
              {typeof ticket.doneAt === 'number' ? ` · ${formatMinutesAgo(ticket.doneAt, now)}` : ''}
            </div>
            {canUndoTicket(ticket, now) && (
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => kitchenAct({ t: 'undo', id: ticket.id })}
              >
                Làm lại
              </button>
            )}
          </div>
        )}

        {isCancelled && (
          <button type="button" className="btn-secondary w-full" onClick={() => onDismiss(ticket.id)}>
            Đã biết
          </button>
        )}
      </div>
    </article>
  );
}
