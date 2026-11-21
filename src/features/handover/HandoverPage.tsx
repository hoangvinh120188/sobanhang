import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../db/hooks';
import type { Handover } from '../../db/schema';
import {
  cancelLastHandover,
  closeHandover,
  handoverCashOutDetails,
  listHandovers,
  previewHandover,
} from '../../domain/handover';
import { vnd } from '../../domain/money';
import type { CategoryAmount } from '../../domain/shift';
import { fmtDateTime } from '../../domain/util';
import { handoverReportFilename, renderHandoverReport } from '../../printing/reportImage';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { ReportShareModal } from '../reports/ReportShareModal';

const LAST_STAFF_KEY = 'sbh.lastHandoverStaff';

function getLastStaffName(): string {
  try {
    return localStorage.getItem(LAST_STAFF_KEY) ?? localStorage.getItem('sbh.lastShiftStaff') ?? '';
  } catch {
    return '';
  }
}

function saveLastStaffName(name: string) {
  try {
    localStorage.setItem(LAST_STAFF_KEY, name.trim());
  } catch {
    /* bỏ qua khi trình duyệt chặn localStorage */
  }
}

function diffDisplay(diff: number) {
  if (diff > 0) return { text: `Thừa ${vnd(diff)}`, cls: 'text-emerald-700' };
  if (diff < 0) return { text: `Thiếu ${vnd(-diff)}`, cls: 'text-red-600' };
  return { text: 'Khớp', cls: 'text-stone-700' };
}

export function HandoverPage() {
  const settings = useSettings();
  const data = useLiveQuery(async () => {
    const [preview, history] = await Promise.all([previewHandover(), listHandovers(30)]);
    return { preview, history };
  }, []);

  const [staffName, setStaffName] = useState(() => getLastStaffName());
  const [keptInput, setKeptInput] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [showCashOut, setShowCashOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [justClosed, setJustClosed] = useState<Handover | null>(null);
  const [viewing, setViewing] = useState<Handover | null>(null);
  const [sharing, setSharing] = useState<Handover | null>(null);

  const preview = data?.preview;
  const history = data?.history ?? [];
  const latestActiveId = history.find((h) => !h.deletedAt)?.id;

  const defaultKept = preview?.ok ? Math.min(preview.cashOnHand, preview.lastKeptCash ?? 0) : 0;
  const effectiveKept = keptInput ?? defaultKept;
  const handedCash = preview?.ok ? preview.cashOnHand - effectiveKept : 0;
  const invalidKept = preview?.ok ? effectiveKept > preview.cashOnHand : false;

  const handleClose = async () => {
    if (busy || !preview?.ok) return;
    if (effectiveKept > preview.cashOnHand) {
      toast('Tiền để lại két không được lớn hơn tiền mặt trong két', 'error');
      document.getElementById('handover-kept-cash')?.focus();
      return;
    }
    const ok = await confirmDialog({
      title: 'Chốt sổ giao tiền?',
      message: `Giao chủ: ${vnd(handedCash)} · Để lại két: ${vnd(effectiveKept)}. Sau khi chốt, các đơn và khoản thu chi trong kỳ không sửa, không hủy được nữa.`,
      okText: 'Chốt sổ',
    });
    if (!ok) return;

    setBusy(true);
    try {
      const closed = await closeHandover({
        handedCash,
        staffName,
        note,
      });
      saveLastStaffName(staffName);
      setKeptInput(null);
      setNote('');
      setShowCashOut(false);
      setJustClosed(closed);
      toast('Đã chốt sổ');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Chốt sổ giao tiền" back="/more">
      {justClosed && (
        <div className="card mb-3 border-brand-200 bg-brand-50 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold text-stone-900">Đã chốt sổ</span>
            <span className="text-sm text-stone-600 tabular-nums">{justClosed.summary.shiftCount} ca</span>
          </div>
          <p className="mt-1 text-sm text-stone-600 tabular-nums">
            Từ {fmtDateTime(justClosed.fromAt)} đến {fmtDateTime(justClosed.closedAt)}
            {justClosed.staffName && ` · ${justClosed.staffName}`}
          </p>
          <div className="mt-3 flex flex-col gap-1.5 border-t border-brand-200 pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-medium text-stone-900">Giao chủ</span>
              <span className="text-2xl font-semibold text-brand-700 tabular-nums">{vnd(justClosed.handedCash)}</span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
              <span className="text-stone-600">Để lại két</span>
              <span className="font-medium text-stone-900 tabular-nums">{vnd(justClosed.keptCash)}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" className="btn-primary w-full" onClick={() => setSharing(justClosed)}>
              <Icon name="share" size={18} /> Gửi phiếu cho chủ
            </button>
            <button type="button" className="btn-secondary w-full" onClick={() => setJustClosed(null)}>
              Xong
            </button>
          </div>
        </div>
      )}

      {!justClosed && preview && !preview.ok && (
        <div className="card p-4">
          <p className="text-stone-700">{preview.reason}</p>
          <Link to="/ca" className="btn-primary mt-3 w-full">
            Đi tới Chốt ca
          </Link>
        </div>
      )}

      {!justClosed && preview?.ok && (
        <div className="flex flex-col gap-3">
          <div className="card p-4">
            <p className="mb-2 text-sm text-stone-600 tabular-nums">
              Từ {fmtDateTime(preview.fromAt)} đến bây giờ · {preview.summary.shiftCount} ca
            </p>

            <Row label="Tiền mặt bán được" value={preview.summary.cashSales} />
            <Row label="Thu nợ" value={preview.summary.debtCollected} />
            <Row label="Thu khác" value={preview.summary.cashIn} />

            <CashOutRow
              amount={preview.summary.cashOut}
              byCategory={preview.cashOutByCategory}
              expanded={showCashOut}
              onToggle={() => setShowCashOut((v) => !v)}
            />

            {preview.summary.cashRefunds > 0 && (
              <Row label="Hoàn tiền hủy đơn" value={-preview.summary.cashRefunds} />
            )}

            <div className="flex items-baseline justify-between gap-3 py-1">
              <span className="min-w-0 text-stone-600">Chênh lệch khi chốt các ca</span>
              <span className={`shrink-0 font-medium tabular-nums ${diffDisplay(preview.summary.shiftDiff).cls}`}>
                {diffDisplay(preview.summary.shiftDiff).text}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-stone-200 pt-3">
              <span className="font-medium text-stone-900">Tiền mặt đang có trong két</span>
              <span className="text-3xl font-semibold text-brand-700 tabular-nums">{vnd(preview.cashOnHand)}</span>
            </div>

            <p className="mt-2 text-sm text-stone-500 tabular-nums">
              Chuyển khoản: {vnd(preview.summary.transferSales)} (vào tài khoản chủ, không giao)
            </p>
            <p className="mt-1 text-sm text-stone-500 tabular-nums">
              Chủ trả ngoài: {vnd(preview.summary.outsidePaid)}
            </p>
          </div>

          <div className="card flex flex-col gap-3 p-4">
            <Field label="Tên người chốt">
              <input
                className="input"
                maxLength={40}
                placeholder="Tên người chốt sổ"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
              />
            </Field>

            <Field
              label="Để lại két làm tiền lẻ"
              hint={preview.lastKeptCash !== undefined ? `Lần trước để lại: ${vnd(preview.lastKeptCash)}` : undefined}
            >
              <MoneyInput id="handover-kept-cash" value={effectiveKept} onChange={setKeptInput} />
            </Field>

            {invalidKept ? (
              <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                Tiền để lại két không được lớn hơn tiền mặt đang có trong két
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-brand-50 px-4 py-3">
                <span className="font-medium text-stone-900">Giao chủ</span>
                <span className="text-3xl font-semibold text-brand-700 tabular-nums">{vnd(handedCash)}</span>
              </div>
            )}

            <Field label="Ghi chú (không bắt buộc)">
              <input
                className="input"
                placeholder="Ghi chú khi giao tiền (nếu có)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>

            <button
              type="button"
              className="btn-primary w-full"
              disabled={busy || invalidKept}
              onClick={handleClose}
            >
              Chốt sổ
            </button>
          </div>
        </div>
      )}

      <h2 className="mt-6 mb-3 px-1 font-medium text-stone-900">Lịch sử chốt sổ</h2>
      {data && history.length === 0 && <Empty>Chưa có lần chốt sổ nào.</Empty>}
      {history.length > 0 && (
        <div className="card divide-y divide-stone-100 overflow-hidden">
          {history.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-stone-50 ${h.deletedAt ? 'opacity-60' : ''}`}
              onClick={() => setViewing(h)}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-stone-900 tabular-nums">{fmtDateTime(h.closedAt)}</span>
                  {h.deletedAt && (
                    <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-600">
                      Đã hủy
                    </span>
                  )}
                </span>
                {h.staffName && (
                  <span className="mt-0.5 block truncate text-sm text-stone-700">Người chốt: {h.staffName}</span>
                )}
                <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums">
                  <span className="font-medium text-stone-900">Giao chủ: {vnd(h.handedCash)}</span>
                  <span className="text-stone-600">Để lại: {vnd(h.keptCash)}</span>
                </span>
              </span>
              <Icon name="right" size={18} className="shrink-0 text-stone-500" />
            </button>
          ))}
        </div>
      )}

      {viewing && (
        <HandoverDetailModal
          handover={viewing}
          isLatestActive={!viewing.deletedAt && viewing.id === latestActiveId}
          onShare={(h) => setSharing(h)}
          onCancelled={() => {
            if (justClosed?.id === viewing.id) setJustClosed(null);
            setViewing(null);
          }}
          onClose={() => setViewing(null)}
        />
      )}

      {sharing && (
        <ReportShareModal
          title="Phiếu chốt sổ giao tiền"
          filename={handoverReportFilename(sharing.closedAt)}
          shareTitle={`Phiếu chốt sổ ${fmtDateTime(sharing.closedAt)}`}
          shareLabel="Gửi phiếu cho chủ"
          render={async () => {
            const details = await handoverCashOutDetails(sharing);
            return renderHandoverReport({
              handover: sharing,
              drawerExpensesByCategory: details.byCategory,
              settings,
            });
          }}
          onClose={() => setSharing(null)}
        />
      )}
    </Page>
  );
}

function HandoverDetailModal({
  handover,
  isLatestActive,
  onShare,
  onCancelled,
  onClose,
}: {
  handover: Handover;
  isLatestActive: boolean;
  onShare: (h: Handover) => void;
  onCancelled: () => void;
  onClose: () => void;
}) {
  const details = useLiveQuery(
    () => handoverCashOutDetails(handover),
    [handover.id, handover.fromAt, handover.closedAt],
  );
  const [showCashOut, setShowCashOut] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleCancel = async () => {
    if (busy) return;
    const ok = await confirmDialog({
      title: 'Hủy lần chốt sổ này?',
      message: 'Hủy chốt sổ thì các khoản trong kỳ được sửa lại. Chỉ làm khi chốt nhầm.',
      okText: 'Hủy lần chốt này',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await cancelLastHandover(handover.id);
      toast('Đã hủy lần chốt sổ');
      onCancelled();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const { summary } = handover;
  const diff = diffDisplay(summary.shiftDiff);

  return (
    <Modal
      title="Chi tiết chốt sổ"
      onClose={onClose}
      footer={
        !handover.deletedAt ? (
          <div className="flex flex-col gap-2">
            <button type="button" className="btn-primary w-full" onClick={() => onShare(handover)}>
              <Icon name="share" size={18} /> Gửi lại phiếu
            </button>
            {isLatestActive && (
              <button
                type="button"
                className="btn-secondary w-full text-red-600"
                disabled={busy}
                onClick={handleCancel}
              >
                Hủy lần chốt này
              </button>
            )}
          </div>
        ) : (
          <button type="button" className="btn-secondary w-full" onClick={onClose}>
            Đóng
          </button>
        )
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
          <span>
            Từ {fmtDateTime(handover.fromAt)} đến {fmtDateTime(handover.closedAt)} · {summary.shiftCount} ca
          </span>
          {handover.deletedAt && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-600">
              Đã hủy
            </span>
          )}
        </div>
        {handover.staffName && (
          <div className="text-sm font-medium text-stone-800">Người chốt: {handover.staffName}</div>
        )}

        <div className="mt-1 border-t border-stone-100 pt-2">
          <Row label="Tiền mặt bán được" value={summary.cashSales} />
          <Row label="Thu nợ" value={summary.debtCollected} />
          <Row label="Thu khác" value={summary.cashIn} />
          <CashOutRow
            amount={summary.cashOut}
            byCategory={details?.byCategory ?? []}
            expanded={showCashOut}
            onToggle={() => setShowCashOut((v) => !v)}
          />
          {summary.cashRefunds > 0 && <Row label="Hoàn tiền hủy đơn" value={-summary.cashRefunds} />}
          <div className="flex items-baseline justify-between gap-3 py-1">
            <span className="min-w-0 text-stone-600">Chênh lệch khi chốt các ca</span>
            <span className={`shrink-0 font-medium tabular-nums ${diff.cls}`}>{diff.text}</span>
          </div>
        </div>

        <div className="border-t border-stone-200 pt-2">
          <div className="flex items-baseline justify-between gap-3 py-1 font-medium text-stone-900">
            <span>Tiền mặt trong két</span>
            <span className="tabular-nums">{vnd(handover.cashOnHand)}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-3 rounded-xl bg-brand-50 px-3 py-2.5">
            <span className="font-medium text-stone-900">Giao chủ</span>
            <span className="text-xl font-semibold text-brand-700 tabular-nums">{vnd(handover.handedCash)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 py-1">
            <span className="text-stone-600">Để lại két</span>
            <span className="font-medium text-stone-900 tabular-nums">{vnd(handover.keptCash)}</span>
          </div>
        </div>

        <div className="border-t border-stone-100 pt-2 text-sm text-stone-500 tabular-nums">
          <p>Chuyển khoản: {vnd(summary.transferSales)} (vào tài khoản chủ, không giao)</p>
          <p className="mt-1">Chủ trả ngoài: {vnd(summary.outsidePaid)}</p>
          {handover.note && <p className="mt-2 text-stone-700">Ghi chú: {handover.note}</p>}
        </div>
      </div>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="min-w-0 text-stone-600">{label}</span>
      <span className="shrink-0 text-stone-900 tabular-nums">{value < 0 ? `-${vnd(-value)}` : vnd(value || 0)}</span>
    </div>
  );
}

function CashOutRow({
  amount,
  byCategory,
  expanded,
  onToggle,
}: {
  amount: number;
  byCategory: CategoryAmount[];
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <button
        type="button"
        className="-mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center justify-between gap-3 rounded-lg px-1 py-1 text-left transition-colors duration-150 hover:bg-stone-50"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="flex min-w-0 items-center gap-1.5 text-stone-600">
          <span>Chi từ két</span>
          <Icon name={expanded ? 'up' : 'down'} size={16} className="shrink-0 text-stone-500" />
        </span>
        <span className="shrink-0 text-stone-900 tabular-nums">{amount > 0 ? `-${vnd(amount)}` : vnd(0)}</span>
      </button>
      {expanded && (
        <div className="pb-1">
          {byCategory.length === 0 ? (
            <div className="py-0.5 pl-4 text-sm text-stone-500">Không có khoản chi nào từ két</div>
          ) : (
            byCategory.map((c) => (
              <div
                key={c.category}
                className="flex items-baseline justify-between gap-3 py-0.5 pl-4 text-sm text-stone-500"
              >
                <span className="min-w-0 truncate">• {c.category}</span>
                <span className="shrink-0 tabular-nums">-{vnd(c.amount)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
