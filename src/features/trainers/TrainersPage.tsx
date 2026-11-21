import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useTrainers } from '../../db/hooks';
import { db, type Trainer } from '../../db/schema';
import { fmt, vnd } from '../../domain/money';
import { monthKeyOf, monthRange } from '../../domain/report';
import {
  payTrainerFee,
  saveTrainer,
  summarizeTrainerMonth,
  type TrainerMonthItem,
} from '../../domain/trainer';
import { fmtDateTime } from '../../domain/util';
import { toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner, useNeedsShiftForGym } from '../../ui/NeedShiftBanner';

type MonthTab = 'month' | 'lastMonth';

function monthKeyFor(tab: MonthTab, now = Date.now()): string {
  const d = new Date(now);
  const target =
    tab === 'lastMonth' ? new Date(d.getFullYear(), d.getMonth() - 1, 1) : new Date(d.getFullYear(), d.getMonth(), 1);
  return monthKeyOf(target.getTime());
}

export function TrainersPage() {
  const [monthTab, setMonthTab] = useState<MonthTab>('month');
  const [editing, setEditing] = useState<Trainer | 'new' | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const month = useMemo(() => monthKeyFor(monthTab), [monthTab]);
  const monthLabel = useMemo(() => monthRange(month).label, [month]);
  const allTrainers = useTrainers() ?? [];

  const report = useLiveQuery(async () => {
    const { from, to } = monthRange(month);
    const [trainers, checkIns, cashEntries, customers] = await Promise.all([
      db.trainers.toArray(),
      db.checkIns.where('at').between(from, to, true, true).toArray(),
      db.cashEntries.toArray(),
      db.customers.toArray(),
    ]);
    return summarizeTrainerMonth(month, { trainers, checkIns, cashEntries, customers });
  }, [month]);

  const reportById = useMemo(
    () => new Map((report?.trainers ?? []).map((item) => [item.trainer.id, item])),
    [report],
  );

  // PT đã nghỉ nhưng không có buổi/khoản chi trong tháng đang chọn vẫn hiển thị ở cuối để mở sửa hoặc làm lại.
  const inactiveWithoutHistory = useMemo(
    () => allTrainers.filter((t) => !t.active && !reportById.has(t.id)),
    [allTrainers, reportById],
  );

  const viewingItem = viewingId ? reportById.get(viewingId) : undefined;
  const viewingTrainer = viewingId
    ? (viewingItem?.trainer ?? allTrainers.find((t) => t.id === viewingId))
    : undefined;

  const fallbackItem = (t: Trainer): TrainerMonthItem => ({
    trainer: t,
    sessionCount: 0,
    totalFee: 0,
    paidFee: 0,
    remainingFee: 0,
    sessions: [],
    payouts: [],
  });

  return (
    <Page
      title="Huấn luyện viên"
      back="/more"
      actions={
        <button
          type="button"
          className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap"
          onClick={() => setEditing('new')}
        >
          <Icon name="plus" size={20} /> Thêm
        </button>
      }
      toolbar={
        <div className="flex gap-2">
          {(
            [
              { id: 'month', label: 'Tháng này' },
              { id: 'lastMonth', label: 'Tháng trước' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`chip min-h-11 ${monthTab === opt.id ? 'chip-on' : ''}`}
              onClick={() => setMonthTab(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      }
    >
      {report && allTrainers.length === 0 && (
        <Empty>
          Chưa có huấn luyện viên nào. Bấm “Thêm” để tạo mới.
        </Empty>
      )}

      {report && allTrainers.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="card p-4">
            <div className="text-sm text-stone-500">Tháng {monthLabel}</div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-stone-500">Tổng buổi PT</div>
                <div className="font-semibold text-stone-900 tabular-nums">{fmt(report.totalSessions)}</div>
              </div>
              <div>
                <div className="text-xs text-stone-500">Tổng tiền công</div>
                <div className="font-semibold text-stone-900 tabular-nums">{vnd(report.totalFee)}</div>
              </div>
              <div>
                <div className="text-xs text-stone-500">Đã trả</div>
                <div className="font-semibold text-stone-900 tabular-nums">{vnd(report.totalPaid)}</div>
              </div>
              <div>
                <div className="text-xs text-stone-500">Còn phải trả</div>
                <div
                  className={`font-semibold tabular-nums ${report.totalRemaining > 0 ? 'text-amber-800' : 'text-brand-700'}`}
                >
                  {vnd(report.totalRemaining)}
                </div>
              </div>
            </div>
          </div>

          {report.trainers.length > 0 && (
            <div className="card divide-y divide-stone-100">
              {report.trainers.map((item) => (
                <TrainerRow
                  key={item.trainer.id}
                  item={item}
                  onClick={() => setViewingId(item.trainer.id)}
                />
              ))}
            </div>
          )}

          {inactiveWithoutHistory.length > 0 && (
            <div>
              <h2 className="mb-2 px-1 text-sm font-medium text-stone-500">Đã nghỉ làm</h2>
              <div className="card divide-y divide-stone-100">
                {inactiveWithoutHistory.map((t) => (
                  <TrainerRow
                    key={t.id}
                    item={fallbackItem(t)}
                    onClick={() => setViewingId(t.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {editing && (
        <TrainerFormModal
          trainer={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}

      {viewingTrainer && (
        <TrainerDetailModal
          item={viewingItem ?? fallbackItem(viewingTrainer)}
          month={month}
          monthLabel={monthLabel}
          onEdit={() => setEditing(viewingTrainer)}
          onClose={() => setViewingId(null)}
        />
      )}
    </Page>
  );
}

function TrainerRow({ item, onClick }: { item: TrainerMonthItem; onClick: () => void }) {
  const t = item.trainer;
  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-stone-50"
      onClick={onClick}
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-stone-900">{t.name}</span>
          {!t.active && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-600">
              Đã nghỉ
            </span>
          )}
        </span>
        <span className="block truncate text-sm text-stone-500 tabular-nums">
          {vnd(t.sessionFee)}/buổi{t.phone ? ` · ${t.phone}` : ''}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end tabular-nums">
        <span className="font-semibold text-stone-900">
          {fmt(item.sessionCount)} buổi · {vnd(item.totalFee)}
        </span>
        {(item.totalFee > 0 || item.paidFee > 0) && (
          <span
            className={`mt-0.5 text-xs font-medium ${item.remainingFee > 0 ? 'text-amber-800' : 'text-emerald-700'}`}
          >
            {item.remainingFee > 0 ? `Còn trả ${vnd(item.remainingFee)}` : 'Đã trả đủ'}
          </span>
        )}
      </span>
    </button>
  );
}

function TrainerFormModal({ trainer, onClose }: { trainer?: Trainer; onClose: () => void }) {
  const [name, setName] = useState(trainer?.name ?? '');
  const [phone, setPhone] = useState(trainer?.phone ?? '');
  const [sessionFee, setSessionFee] = useState(trainer?.sessionFee ?? 100_000);
  const [active, setActive] = useState(trainer?.active ?? true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await saveTrainer({ id: trainer?.id, name, phone, sessionFee, active });
      toast(trainer ? 'Đã cập nhật thông tin PT' : 'Đã thêm huấn luyện viên');
      onClose();
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={trainer ? 'Sửa huấn luyện viên' : 'Thêm huấn luyện viên'}
      onClose={onClose}
      footer={
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void save()}>
          Lưu
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Tên huấn luyện viên">
          <input
            className="input"
            autoFocus={!trainer}
            placeholder="Ví dụ: Thầy Hùng"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Số điện thoại (không bắt buộc)">
          <input
            className="input"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Field label="Tiền công mỗi buổi">
          <MoneyInput value={sessionFee} onChange={setSessionFee} />
        </Field>
        <div className="rounded-xl bg-stone-50 px-3">
          <Toggle
            checked={active}
            onChange={setActive}
            label="Đang làm việc"
            hint="Tắt nếu PT đã nghỉ làm (ẩn khỏi danh sách chọn, vẫn giữ lịch sử)."
          />
        </div>
      </div>
    </Modal>
  );
}

function TrainerDetailModal({
  item,
  month,
  monthLabel,
  onEdit,
  onClose,
}: {
  item: TrainerMonthItem;
  month: string;
  monthLabel: string;
  onEdit: () => void;
  onClose: () => void;
}) {
  const t = item.trainer;
  const [paying, setPaying] = useState(false);

  return (
    <>
      <Modal title={t.name} onClose={onClose}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
              <span className="font-medium text-stone-900 tabular-nums">{vnd(t.sessionFee)}/buổi</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${t.active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}
              >
                {t.active ? 'Đang làm' : 'Đã nghỉ'}
              </span>
            </div>
            <button type="button" className="btn-secondary min-h-11 px-3 text-sm" onClick={onEdit}>
              <Icon name="edit" size={16} />
              <span>Sửa</span>
            </button>
          </div>

          {t.phone && (
            <a
              href={`tel:${t.phone.replace(/\s+/g, '')}`}
              className="btn-secondary justify-between px-3"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon name="phone" size={18} className="shrink-0" />
                <span className="truncate tabular-nums">{t.phone}</span>
              </span>
              <span className="shrink-0 text-sm font-medium text-brand-700">Gọi</span>
            </a>
          )}

          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-stone-600">Tháng {monthLabel}</span>
              <span className="text-sm font-medium text-stone-900 tabular-nums">
                {fmt(item.sessionCount)} buổi
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-stone-600">Tổng tiền công</span>
                <span className="font-medium text-stone-900 tabular-nums">{vnd(item.totalFee)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-stone-600">Đã trả</span>
                <span className="font-medium text-stone-900 tabular-nums">{vnd(item.paidFee)}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-stone-200 pt-2">
                <span className="font-medium text-stone-900">Còn phải trả</span>
                <span
                  className={`text-xl font-semibold tabular-nums ${item.remainingFee > 0 ? 'text-amber-800' : 'text-brand-700'}`}
                >
                  {vnd(item.remainingFee)}
                </span>
              </div>
            </div>
            <button
              type="button"
              className={`${item.remainingFee > 0 ? 'btn-primary' : 'btn-secondary'} mt-4 w-full`}
              onClick={() => setPaying(true)}
            >
              {item.remainingFee > 0 ? 'Trả tiền công' : 'Trả thêm tiền công'}
            </button>
          </div>

          {item.payouts.length > 0 && (
            <div>
              <div className="label">Đã trả trong tháng {monthLabel}</div>
              <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
                {item.payouts.map((p) => (
                  <div key={p.cashEntryId} className="flex min-h-14 items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-stone-900">{p.note}</div>
                      <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                        {fmtDateTime(p.at)} · {p.paidFrom === 'outside' ? 'Chủ trả ngoài' : 'Lấy từ két'}
                      </div>
                    </div>
                    <span className="shrink-0 font-medium text-stone-900 tabular-nums">{vnd(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="label">Các buổi dạy trong tháng</div>
            {item.sessions.length === 0 ? (
              <p className="text-sm text-stone-500">Chưa có buổi dạy nào trong tháng này.</p>
            ) : (
              <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
                {item.sessions.map((s) => (
                  <div key={s.checkInId} className="flex min-h-14 items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-stone-900">{s.customerName}</div>
                      <div className="mt-0.5 text-xs text-stone-500 tabular-nums">{fmtDateTime(s.at)}</div>
                    </div>
                    <span className="shrink-0 font-medium text-stone-900 tabular-nums">{vnd(s.fee)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {paying && (
        <PayTrainerModal
          trainer={t}
          month={month}
          monthLabel={monthLabel}
          remainingFee={item.remainingFee}
          onClose={() => setPaying(false)}
        />
      )}
    </>
  );
}

function PayTrainerModal({
  trainer,
  month,
  monthLabel,
  remainingFee,
  onClose,
}: {
  trainer: Trainer;
  month: string;
  monthLabel: string;
  remainingFee: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(Math.max(0, remainingFee));
  const [paidFrom, setPaidFrom] = useState<'drawer' | 'outside'>('drawer');
  const [note, setNote] = useState(`Tiền công PT ${trainer.name} tháng ${monthLabel}`);
  const [busy, setBusy] = useState(false);
  const needsShift = useNeedsShiftForGym();
  const blockedByShift = needsShift && paidFrom === 'drawer';

  const confirm = async () => {
    if (busy) return;
    if (amount <= 0) {
      toast('Số tiền phải lớn hơn 0', 'error');
      return;
    }
    setBusy(true);
    try {
      await payTrainerFee({
        trainerId: trainer.id,
        month,
        amount,
        paidFrom,
        note,
      });
      toast('Đã ghi trả tiền công');
      onClose();
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Trả tiền công · ${trainer.name}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          <NeedShiftBanner show={blockedByShift} />
          <button
            type="button"
            className="btn-primary btn-lg w-full tabular-nums"
            disabled={busy || amount <= 0 || blockedByShift}
            onClick={() => void confirm()}
          >
            Xác nhận trả {amount > 0 ? vnd(amount) : ''}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-stone-600 tabular-nums">
          Tháng {monthLabel} · Còn phải trả:{' '}
          <span className="font-semibold text-stone-900">{vnd(remainingFee)}</span>
        </p>

        <Field label="Số tiền">
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>

        <div>
          <span className="label">Nguồn tiền</span>
          <div className="flex gap-2">
            {(
              [
                { value: 'drawer', label: 'Lấy từ két' },
                { value: 'outside', label: 'Chủ trả ngoài' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={paidFrom === opt.value}
                className={`chip min-h-11 flex-1 justify-center ${paidFrom === opt.value ? 'chip-on' : ''}`}
                onClick={() => setPaidFrom(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {paidFrom === 'outside' && (
            <span className="mt-1.5 block text-xs text-stone-500">
              Không trừ vào tiền trong két khi chốt ca.
            </span>
          )}
        </div>

        <Field label="Ghi chú">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
