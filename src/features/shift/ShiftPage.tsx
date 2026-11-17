import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { vnd } from '../../domain/money';
import { closeShift, getOpenShift, listClosedShifts, openShift, shiftSummary } from '../../domain/shift';
import { dayKey, fmtDate, fmtDateTime, fmtTime } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Empty, Field, MoneyInput } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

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
  const data = useLiveQuery(async () => {
    const open = await getOpenShift();
    const [summary, recent] = await Promise.all([
      open ? shiftSummary(open) : Promise.resolve(undefined),
      listClosedShifts(30),
    ]);
    return { open: open ?? null, summary, recent };
  }, []);

  const [openingCash, setOpeningCash] = useState(0);
  const [countedCash, setCountedCash] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const open = data?.open ?? null;
  const summary = data?.summary;
  const recent = data?.recent ?? [];

  const handleOpen = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await openShift(openingCash);
      setOpeningCash(0);
      setCountedCash(null);
      setNote('');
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
      await closeShift(open.id, countedCash, note);
      setCountedCash(null);
      setNote('');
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
      {data && !open && (
        <div className="card flex flex-col gap-3 p-4">
          <p className="text-sm text-stone-600">Nhập số tiền lẻ có sẵn trong két trước khi bắt đầu bán.</p>
          <Field label="Tiền có sẵn trong két">
            <MoneyInput value={openingCash} onChange={setOpeningCash} />
          </Field>
          <button className="btn-primary w-full" disabled={busy} onClick={handleOpen}>
            Mở ca
          </button>
        </div>
      )}

      {open && summary && (
        <div className="flex flex-col gap-3">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="text-sm text-stone-600">Mở ca lúc {fmtDateTime(open.openedAt)}</span>
              <span className="text-sm text-stone-500 tabular-nums">{summary.orderCount} đơn</span>
            </div>

            <Row label="Tiền đầu ca" value={open.openingCash} />
            <Row label="Bán tiền mặt" value={summary.cashSales} />
            <Row label="Thu nợ" value={summary.debtCollected} />
            <Row label="Thu thêm" value={summary.cashIn} />
            <Row label="Chi ra" value={-summary.cashOut} />
            {!!summary.cashRefunds && <Row label="Trả lại khách (huỷ đơn ca trước)" value={-summary.cashRefunds} />}

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-stone-200 pt-3">
              <span className="font-medium text-stone-900">Tiền mặt phải có</span>
              <span className="text-3xl font-semibold text-brand-700 tabular-nums">{vnd(summary.expectedCash)}</span>
            </div>

            <p className="mt-2 text-sm text-stone-500 tabular-nums">
              Chuyển khoản (không tính vào két): {vnd(summary.transferSales)}
            </p>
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

            <button className="btn-primary w-full" disabled={busy} onClick={handleClose}>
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
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-stone-600 tabular-nums">
                  <span>Phải có: {vnd(expected)}</span>
                  <span>Đếm được: {vnd(counted)}</span>
                </div>
                {s.note && <p className="mt-1 text-sm text-stone-500">{s.note}</p>}
              </div>
            );
          })}
        </div>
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
