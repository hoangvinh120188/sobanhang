import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useSettings } from '../../db/hooks';
import type { Shift } from '../../db/schema';
import { getLatestHandover } from '../../domain/handover';
import { vnd } from '../../domain/money';
import {
  closeShift,
  getOpenShift,
  listClosedShifts,
  openShift,
  shiftCashOutDetails,
  shiftSummary,
} from '../../domain/shift';
import { dayKey, fmtDate, fmtDateTime, fmtTime } from '../../domain/util';
import { renderShiftReport } from '../../printing/reportImage';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { ReportShareModal } from '../reports/ReportShareModal';

const LAST_STAFF_KEY = 'sbh.lastShiftStaff';

function getLastStaffName(): string {
  try {
    return localStorage.getItem(LAST_STAFF_KEY) ?? '';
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

function diffInfo(counted: number, expected: number) {
  const diff = counted - expected;
  if (diff > 0) {
    return {
      text: `Thừa ${vnd(diff)}`,
      cls: 'text-emerald-700',
      boxCls: 'bg-emerald-50 text-emerald-700',
    };
  }
  if (diff < 0) {
    return {
      text: `Thiếu ${vnd(-diff)}`,
      cls: 'text-red-600',
      boxCls: 'bg-red-50 text-red-600',
    };
  }
  return {
    text: 'Khớp',
    cls: 'text-stone-700',
    boxCls: 'bg-stone-100 text-stone-700',
  };
}

function formatShiftRange(openedAt: number, closedAt?: number): string {
  const start = fmtTime(openedAt);
  if (!closedAt) return start;
  if (dayKey(openedAt) === dayKey(closedAt)) return `${start}–${fmtTime(closedAt)}`;
  return `${start}–${fmtDateTime(closedAt)}`;
}

export function ShiftPage() {
  const settings = useSettings();
  const data = useLiveQuery(async () => {
    const open = await getOpenShift();
    const [summary, openCashOut, recent, latestHandover] = await Promise.all([
      open ? shiftSummary(open) : Promise.resolve(undefined),
      open ? shiftCashOutDetails(open) : Promise.resolve(undefined),
      listClosedShifts(30),
      getLatestHandover(),
    ]);
    return { open: open ?? null, summary, openCashOut, recent, latestHandover: latestHandover ?? null };
  }, []);

  const [staffName, setStaffName] = useState(() => getLastStaffName());
  const [openingCash, setOpeningCash] = useState<number | null>(null);
  const [countedCash, setCountedCash] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [justClosed, setJustClosed] = useState<Shift | null>(null);
  const [sharingShift, setSharingShift] = useState<Shift | null>(null);

  const open = data?.open ?? null;
  const summary = data?.summary;
  const openCashOut = data?.openCashOut;
  const recent = data?.recent ?? [];
  const latestClosed = recent[0];
  const latestHandover = data?.latestHandover ?? null;
  const useHandoverKept =
    !!latestHandover &&
    (!latestClosed ||
      latestHandover.closedAt > (latestClosed.closedAt ?? 0) ||
      latestHandover.shiftIds.includes(latestClosed.id));
  const effectiveOpeningCash = openingCash ?? (useHandoverKept ? latestHandover.keptCash : 0);
  const openingHint = useHandoverKept
    ? `Theo lần chốt sổ ${fmtDate(latestHandover.closedAt)}`
    : latestClosed?.countedCash !== undefined
      ? `Ca trước đếm được: ${vnd(latestClosed.countedCash)}`
      : undefined;

  const handleOpen = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await openShift(effectiveOpeningCash, staffName);
      saveLastStaffName(staffName);
      setOpeningCash(null);
      setCountedCash(null);
      setNote('');
      setJustClosed(null);
      toast('Đã mở ca');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async () => {
    if (busy || !open || !summary) return;
    if (countedCash === null) {
      toast('Chưa nhập tiền đếm được', 'error');
      document.getElementById('shift-counted-cash')?.focus();
      return;
    }
    const info = diffInfo(countedCash, summary.expectedCash);
    const ok = await confirmDialog({
      title: 'Chốt ca?',
      message: `Tiền đếm được: ${vnd(countedCash)} (${info.text}).`,
      okText: 'Chốt ca',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const closed = await closeShift(open.id, countedCash, note);
      setOpeningCash(null);
      setCountedCash(null);
      setNote('');
      setStaffName(getLastStaffName());
      setJustClosed(closed);
      toast('Đã chốt ca');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const liveDiff = summary && countedCash !== null ? diffInfo(countedCash, summary.expectedCash) : null;

  return (
    <Page title="Chốt ca" back="/more">
      {data && !open && justClosed && (
        <div className="card mb-3 border-brand-200 bg-brand-50 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold text-stone-900">Ca vừa chốt</span>
            <span className={`text-sm font-medium tabular-nums ${diffInfo(justClosed.countedCash ?? 0, justClosed.summary?.expectedCash ?? justClosed.openingCash).cls}`}>
              {diffInfo(justClosed.countedCash ?? 0, justClosed.summary?.expectedCash ?? justClosed.openingCash).text}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {fmtDate(justClosed.openedAt)} · {formatShiftRange(justClosed.openedAt, justClosed.closedAt)}
            {justClosed.staffName && ` · ${justClosed.staffName}`}
          </p>
          <button type="button" className="btn-primary mt-3 w-full" onClick={() => setSharingShift(justClosed)}>
            <Icon name="share" size={18} /> Gửi báo cáo ca
          </button>
        </div>
      )}

      {data && !open && (
        <div className="card flex flex-col gap-3 p-4">
          <p className="text-sm text-stone-600">Nhập tên người trực và số tiền lẻ có sẵn trong két trước khi bán.</p>
          <Field label="Người trực">
            <input
              className="input"
              maxLength={40}
              placeholder="Tên người trực ca"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
            />
          </Field>
          <Field label="Tiền có sẵn trong két" hint={openingHint}>
            <MoneyInput value={effectiveOpeningCash} onChange={setOpeningCash} />
          </Field>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={handleOpen}>
            Mở ca
          </button>
        </div>
      )}

      {open && summary && (
        <div className="flex flex-col gap-3">
          <div className="card p-4">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="text-sm text-stone-600">Mở ca lúc {fmtDateTime(open.openedAt)}</span>
              <span className="text-sm text-stone-500 tabular-nums">{summary.orderCount} đơn</span>
            </div>
            {open.staffName && <div className="mb-2 text-sm font-medium text-stone-800">Người trực: {open.staffName}</div>}

            <Row label="Tiền đầu ca" value={open.openingCash} />
            <Row label="Bán tiền mặt" value={summary.cashSales} />
            <Row label="Thu nợ" value={summary.debtCollected} />
            <Row label="Thu thêm" value={summary.cashIn} />
            <Row label="Chi từ két" value={-summary.cashOut} />
            {openCashOut?.byCategory.map((c) => (
              <div key={c.category} className="flex items-baseline justify-between gap-3 py-0.5 pl-4 text-sm text-stone-500">
                <span>• {c.category}</span>
                <span className="tabular-nums">-{vnd(c.amount)}</span>
              </div>
            ))}
            {!!summary.cashRefunds && <Row label="Trả lại khách (huỷ đơn ca trước)" value={-summary.cashRefunds} />}

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-stone-200 pt-3">
              <span className="font-medium text-stone-900">Tiền mặt phải có</span>
              <span className="text-3xl font-semibold text-brand-700 tabular-nums">{vnd(summary.expectedCash)}</span>
            </div>

            <p className="mt-2 text-sm text-stone-500 tabular-nums">
              Chuyển khoản (không tính vào két): {vnd(summary.transferSales)}
            </p>
            {(openCashOut?.outsideTotal ?? 0) > 0 && (
              <p className="mt-1 text-sm text-stone-500 tabular-nums">
                Chi trả ngoài (không trừ két): {vnd(openCashOut!.outsideTotal)}
              </p>
            )}
          </div>

          <div className="card flex flex-col gap-3 p-4">
            <Field label="Tiền đếm được">
              <MoneyInput
                id="shift-counted-cash"
                value={countedCash ?? 0}
                onChange={setCountedCash}
                placeholder="Nhập tiền đếm được"
              />
            </Field>

            {liveDiff && (
              <div className={`rounded-xl px-4 py-3 font-medium tabular-nums ${liveDiff.boxCls}`}>{liveDiff.text}</div>
            )}

            <Field label="Ghi chú">
              <input
                className="input"
                placeholder="Ghi chú ca bán (nếu có)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>

            <button type="button" className="btn-primary w-full" disabled={busy} onClick={handleClose}>
              Chốt ca
            </button>
          </div>
        </div>
      )}

      <h2 className="mt-6 mb-3 px-1 font-medium text-stone-900">Các ca trước</h2>
      {data && recent.length === 0 && <Empty>Chưa có ca nào được chốt.</Empty>}
      {recent.length > 0 && (
        <div className="card divide-y divide-stone-100">
          {recent.map((s) => {
            const expected = s.summary?.expectedCash ?? s.openingCash;
            const counted = s.countedCash ?? 0;
            const d = diffInfo(counted, expected);
            return (
              <div key={s.id} className="min-h-14 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <span className="font-medium text-stone-900">
                    {fmtDate(s.openedAt)} · {formatShiftRange(s.openedAt, s.closedAt)}
                  </span>
                  <span className={`shrink-0 text-sm font-medium tabular-nums ${d.cls}`}>{d.text}</span>
                </div>
                {s.staffName && <div className="mt-0.5 text-sm text-stone-700">Người trực: {s.staffName}</div>}
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-stone-600 tabular-nums">
                  <span>Phải có: {vnd(expected)}</span>
                  <span>Đếm được: {vnd(counted)}</span>
                </div>
                {s.note && <p className="mt-1 text-sm text-stone-500">{s.note}</p>}
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    className="btn-secondary min-h-11 px-3 text-sm"
                    onClick={() => setSharingShift(s)}
                  >
                    <Icon name="share" size={16} /> Gửi báo cáo ca
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sharingShift && (
        <ReportShareModal
          title="Báo cáo ca"
          filename={`bao-cao-ca-${dayKey(sharingShift.openedAt)}.png`}
          shareTitle={`Báo cáo ca ${fmtDate(sharingShift.openedAt)}`}
          shareLabel="Gửi báo cáo ca"
          render={async () => {
            const sum = sharingShift.summary ?? (await shiftSummary(sharingShift, sharingShift.closedAt));
            const details = await shiftCashOutDetails(sharingShift, sharingShift.closedAt);
            return renderShiftReport({
              shift: sharingShift,
              summary: sum,
              drawerExpensesByCategory: details.byCategory,
              outsideExpenseTotal: details.outsideTotal,
              settings,
            });
          }}
          onClose={() => setSharingShift(null)}
        />
      )}
    </Page>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-stone-600">{label}</span>
      <span className="text-stone-900 tabular-nums">{value < 0 ? `-${vnd(-value)}` : vnd(value || 0)}</span>
    </div>
  );
}
