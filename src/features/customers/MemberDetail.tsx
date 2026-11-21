import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCustomerCheckIns, useCustomerMemberships, useSettings, useTrainers } from '../../db/hooks';
import { db, type CheckIn, type Membership } from '../../db/schema';
import { undoCheckIn } from '../../domain/checkin';
import { collectDebt } from '../../domain/debt';
import {
  daysLeft,
  diffDays,
  fmtDay,
  fmtShortDay,
  gymMemberSummary,
  membershipStatus,
  nextPaymentDay,
  pauseMembership,
  resumeMembership,
  sessionsLeft,
  type MemberSummaryStatus,
  type MembershipStatus,
} from '../../domain/membership';
import { vnd } from '../../domain/money';
import { setMembershipTrainer } from '../../domain/trainer';
import { dayKey, fmtDateTime } from '../../domain/util';
import { renderMemberCard } from '../../printing/memberCard';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Field, MoneyInput } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { NeedShiftBanner, useNeedsShiftForGym } from '../../ui/NeedShiftBanner';
import { useCart } from '../pos/cartStore';
import { PrintModal } from '../pos/PrintModal';

export const MEMBER_STATUS_META: Record<MemberSummaryStatus | MembershipStatus, { label: string; cls: string }> = {
  active: { label: 'Còn hạn', cls: 'bg-emerald-100 text-emerald-800' },
  expiring: { label: 'Sắp hết', cls: 'bg-amber-100 text-amber-900' },
  expired: { label: 'Hết hạn', cls: 'bg-red-100 text-red-700' },
  paused: { label: 'Bảo lưu', cls: 'bg-stone-200 text-stone-700' },
  upcoming: { label: 'Chưa bắt đầu', cls: 'bg-sky-100 text-sky-800' },
  cancelled: { label: 'Đã huỷ', cls: 'bg-stone-200 text-stone-500' },
  none: { label: 'Chưa có gói', cls: 'bg-stone-100 text-stone-500' },
};

function remainingText(m: Membership, today: string, chainEndDay?: string): string {
  const days =
    chainEndDay && !m.pausedFrom
      ? Math.max(0, diffDays(m.startDay > today ? m.startDay : today, chainEndDay) + 1)
      : daysLeft(m, today);
  const leftSess = sessionsLeft(m);
  if (leftSess !== undefined) {
    return `Còn ${leftSess}/${m.sessionsTotal} buổi · còn ${days} ngày`;
  }
  return `Còn ${days} ngày`;
}

export function MemberDetail({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const settings = useSettings();
  const navigate = useNavigate();
  const customer = useLiveQuery(() => db.customers.get(customerId), [customerId]);
  const memberships = useCustomerMemberships(customerId);
  const checkIns = useCustomerCheckIns(customerId);
  const trainers = useTrainers() ?? [];
  const entries = useLiveQuery(
    async () => (await db.debtEntries.where('customerId').equals(customerId).toArray()).sort((a, b) => b.at - a.at),
    [customerId],
  );
  const [amount, setAmount] = useState(0);
  const [showCard, setShowCard] = useState(false);
  const needsShift = useNeedsShiftForGym();
  if (!customer) return null;

  const today = dayKey(Date.now());
  const list = memberships ?? [];
  const summary = gymMemberSummary(list, today);
  const current = summary.current;
  const currentMeta = MEMBER_STATUS_META[summary.status];
  const chainEndDay = current ? (summary.endDay ?? current.endDay) : undefined;
  const nextPay = nextPaymentDay(summary);
  const membershipById = new Map(list.map((m) => [m.id, m]));
  const trainerById = new Map(trainers.map((t) => [t.id, t]));
  const activeTrainers = trainers.filter((t) => t.active);

  const configuredLevels = settings.memberLevels ?? [];
  const levelOptions =
    customer.level && !configuredLevels.includes(customer.level)
      ? [...configuredLevels, customer.level]
      : configuredLevels;

  const patch = (p: { name?: string; phone?: string; level?: string; birthday?: string }) =>
    db.customers.update(customer.id, { ...p, updatedAt: Date.now() });

  const renew = async () => {
    const cart = useCart.getState();
    if (cart.items.length > 0 && cart.dirty) {
      const ok = await confirmDialog({
        title: 'Bỏ đơn đang bấm dở?',
        message: 'Màn bán hàng đang có món chưa lưu.',
        okText: 'Bỏ và gia hạn',
        danger: true,
      });
      if (!ok) return;
    }
    cart.clear();
    cart.setCustomer({ id: customer.id, name: customer.name });
    onClose();
    navigate(settings.businessType === 'gym' ? '/ban-hang' : '/');
  };

  const handlePause = async (m: Membership) => {
    const ok = await confirmDialog({
      title: `Bảo lưu gói “${m.name}”?`,
      message: 'Ngày hết hạn sẽ được cộng thêm số ngày nghỉ khi hội viên tiếp tục tập.',
      okText: 'Bảo lưu',
    });
    if (!ok) return;
    try {
      await pauseMembership(m.id);
      toast('Đã bảo lưu gói tập');
    } catch (e) {
      toastError(e);
    }
  };

  const handleResume = async (m: Membership) => {
    const gap = m.pausedFrom ? Math.max(0, diffDays(m.pausedFrom, today)) : 0;
    const ok = await confirmDialog({
      title: 'Tiếp tục tập?',
      message:
        gap > 0
          ? `Đã bảo lưu ${gap} ngày. Ngày hết hạn sẽ được cộng thêm ${gap} ngày.`
          : 'Kết thúc bảo lưu trong hôm nay (không cộng thêm ngày).',
      okText: 'Tiếp tục tập',
    });
    if (!ok) return;
    try {
      await resumeMembership(m.id);
      toast(gap > 0 ? `Đã cộng thêm ${gap} ngày tập` : 'Đã tiếp tục tập');
    } catch (e) {
      toastError(e);
    }
  };

  const collect = async () => {
    try {
      await collectDebt(customer.id, amount);
      toast(`Đã thu ${vnd(amount)}`);
      setAmount(0);
    } catch (e) {
      toastError(e);
    }
  };

  const remove = async () => {
    if (customer.debt !== 0) return toast('Hội viên còn nợ, chưa xóa được', 'error');
    if (!(await confirmDialog({ title: `Xóa hội viên “${customer.name}”?`, okText: 'Xóa', danger: true }))) return;
    await db.customers.update(customer.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    toast(`Đã xóa “${customer.name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.customers.update(customer.id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
    onClose();
  };

  const handleUndoCheckIn = async (ci: CheckIn) => {
    const ok = await confirmDialog({
      title: ci.trainerId ? 'Huỷ buổi PT này?' : 'Huỷ lượt điểm danh này?',
      message: ci.usedSession ? 'Hệ thống sẽ hoàn lại 1 buổi vào gói tập.' : undefined,
      okText: 'Huỷ lượt',
      danger: true,
    });
    if (!ok) return;
    try {
      await undoCheckIn(ci.id, today);
      toast('Đã huỷ lượt điểm danh');
    } catch (e) {
      toastError(e);
    }
  };

  const handleChangeTrainer = async (membershipId: string, nextTrainerId: string) => {
    try {
      await setMembershipTrainer(membershipId, nextTrainerId || undefined);
      toast('Đã cập nhật PT phụ trách');
    } catch (e) {
      toastError(e);
    }
  };

  const canPause =
    current && current.days === undefined && (summary.status === 'active' || summary.status === 'expiring');
  const canResume = current && summary.status === 'paused';

  return (
    <>
    <Modal title={customer.name} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {customer.phone && (
            <a href={`tel:${customer.phone.replace(/\s+/g, '')}`} className="btn-secondary min-w-0 flex-1 justify-between px-3">
              <span className="flex min-w-0 items-center gap-2">
                <Icon name="phone" size={18} className="shrink-0" />
                <span className="truncate tabular-nums">{customer.phone}</span>
              </span>
              <span className="shrink-0 text-sm font-medium text-brand-700">Gọi</span>
            </a>
          )}
          <button
            type="button"
            className="btn-secondary shrink-0 px-3"
            onClick={() => setShowCard(true)}
          >
            <Icon name="scan" size={18} />
            <span>Thẻ hội viên</span>
          </button>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-stone-500">Gói hiện tại</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${currentMeta.cls}`}>
              {currentMeta.label}
            </span>
          </div>
          {current ? (
            <>
              <div className="mt-1.5 text-lg font-semibold text-stone-900">{current.name}</div>
              <div className="mt-1 text-sm text-stone-600 tabular-nums">
                {fmtDay(current.startDay)} → {fmtDay(chainEndDay!)}
              </div>
              {summary.endDay && summary.endDay !== current.endDay && (
                <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                  Đã gia hạn nối tiếp (gói hiện tại đến {fmtDay(current.endDay)})
                </div>
              )}
              <div className="mt-1 text-sm font-medium text-stone-800 tabular-nums">
                {remainingText(current, today, summary.endDay)}
              </div>
              {nextPay && (
                <div className="mt-1 text-sm font-medium text-brand-700 tabular-nums">
                  Đóng tiếp {fmtShortDay(nextPay)} ({fmtDay(nextPay)})
                </div>
              )}
              {current.pausedFrom && (
                <div className="mt-1 text-xs text-stone-600 tabular-nums">
                  Đang bảo lưu từ {fmtDay(current.pausedFrom)}
                </div>
              )}
              {current.pausedDays > 0 && (
                <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                  Đã bảo lưu {current.pausedDays} ngày
                </div>
              )}
              {current.pt && (
                <div className="mt-3">
                  <Field label="PT phụ trách">
                    <select
                      className="input"
                      value={current.trainerId ?? ''}
                      onChange={(e) => void handleChangeTrainer(current.id, e.target.value)}
                    >
                      <option value="">Chưa chọn</option>
                      {current.trainerId &&
                        trainerById.get(current.trainerId) &&
                        !trainerById.get(current.trainerId)!.active && (
                          <option value={current.trainerId}>
                            {trainerById.get(current.trainerId)!.name} (đã nghỉ)
                          </option>
                        )}
                      {activeTrainers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
            </>
          ) : (
            <p className="mt-1.5 text-sm text-stone-600">Hội viên chưa đăng ký gói tập nào.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-w-0 flex-1" onClick={() => void renew()}>
              Gia hạn
            </button>
            {canPause && (
              <button type="button" className="btn-secondary min-w-0 flex-1" onClick={() => void handlePause(current)}>
                Bảo lưu
              </button>
            )}
            {canResume && (
              <button type="button" className="btn-secondary min-w-0 flex-1" onClick={() => void handleResume(current)}>
                Tiếp tục tập
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tên hội viên">
            <input
              className="input"
              defaultValue={customer.name}
              onBlur={(e) => e.target.value.trim() && void patch({ name: e.target.value.trim() })}
            />
          </Field>
          <Field label="Số điện thoại">
            <input
              className="input"
              inputMode="tel"
              defaultValue={customer.phone}
              onBlur={(e) => void patch({ phone: e.target.value.trim() })}
            />
          </Field>
          {levelOptions.length > 0 && (
            <Field label="Cấp độ">
              <select
                className="input"
                value={customer.level ?? ''}
                onChange={(e) => void patch({ level: e.target.value || undefined })}
              >
                <option value="">Không có</option>
                {levelOptions.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Ngày sinh">
            <input
              type="date"
              className="input"
              max={today}
              value={customer.birthday ?? ''}
              onChange={(e) => void patch({ birthday: e.target.value || undefined })}
            />
          </Field>
        </div>

        <div>
          <div className="label">Lịch sử các gói</div>
          {list.length === 0 ? (
            <p className="text-sm text-stone-500">Chưa có gói tập nào.</p>
          ) : (
            <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
              {list.map((m) => {
                const st = membershipStatus(m, today);
                const meta = MEMBER_STATUS_META[st];
                const leftSess = sessionsLeft(m);
                const assignedTrainer = m.trainerId ? trainerById.get(m.trainerId) : undefined;
                return (
                  <div key={m.id} className="flex flex-col gap-2 px-3 py-2.5 text-sm">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-stone-900">{m.name}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-0.5 text-stone-600 tabular-nums">
                          {fmtDay(m.startDay)} → {fmtDay(m.endDay)}
                          {leftSess !== undefined && ` · còn ${leftSess}/${m.sessionsTotal} buổi`}
                          {m.pausedDays > 0 && ` · bảo lưu ${m.pausedDays} ngày`}
                          {m.pt && ` · ${assignedTrainer ? `PT ${assignedTrainer.name}` : 'Chưa chọn PT'}`}
                        </div>
                      </div>
                      {m.id !== current?.id && m.days === undefined && (st === 'active' || st === 'expiring') && (
                        <button
                          type="button"
                          className="btn-secondary min-h-11 shrink-0 px-3 text-xs"
                          onClick={() => void handlePause(m)}
                        >
                          Bảo lưu
                        </button>
                      )}
                      {m.id !== current?.id && st === 'paused' && (
                        <button
                          type="button"
                          className="btn-secondary min-h-11 shrink-0 px-3 text-xs"
                          onClick={() => void handleResume(m)}
                        >
                          Tiếp tục
                        </button>
                      )}
                    </div>
                    {m.pt && !m.cancelledAt && m.id !== current?.id && (
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 text-xs font-medium text-stone-600">Đổi PT:</span>
                        <select
                          className="input min-h-11 flex-1 text-sm"
                          aria-label={`PT phụ trách ${m.name}`}
                          value={m.trainerId ?? ''}
                          onChange={(e) => void handleChangeTrainer(m.id, e.target.value)}
                        >
                          <option value="">Chưa chọn</option>
                          {assignedTrainer && !assignedTrainer.active && (
                            <option value={assignedTrainer.id}>{assignedTrainer.name} (đã nghỉ)</option>
                          )}
                          {activeTrainers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="label">Lịch sử tới tập</div>
          {!checkIns || checkIns.length === 0 ? (
            <p className="text-sm text-stone-500">Chưa có lượt tập nào.</p>
          ) : (
            <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
              {checkIns.map((ci) => {
                const plan = ci.membershipId ? membershipById.get(ci.membershipId) : undefined;
                const trainer = ci.trainerId ? trainerById.get(ci.trainerId) : undefined;
                const isDayPass = plan?.days !== undefined;
                return (
                  <div key={ci.id} className="flex min-h-14 items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-stone-900 tabular-nums">{fmtDateTime(ci.at)}</span>
                        {ci.trainerId && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                            Buổi PT
                          </span>
                        )}
                        {isDayPass && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            Vé ngày
                          </span>
                        )}
                        {ci.usedSession && (
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                            -1 buổi
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-stone-500">
                        {ci.trainerId
                          ? `${plan ? plan.name : 'Gói PT'} · PT ${trainer?.name ?? 'PT'}`
                          : plan
                            ? plan.name
                            : 'Vào không theo gói'}
                      </div>
                    </div>
                    {ci.dayKey === today && !isDayPass && (
                      <button
                        type="button"
                        className="btn-ghost min-h-11 shrink-0 px-3 text-xs text-stone-600"
                        onClick={() => void handleUndoCheckIn(ci)}
                      >
                        Huỷ
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {(customer.debt !== 0 || (entries && entries.length > 0)) && (
          <div className="border-t border-stone-200 pt-4">
            <div className={`rounded-2xl p-4 text-center ${customer.debt > 0 ? 'bg-red-50' : 'bg-stone-100'}`}>
              <div className="text-sm text-stone-500">{customer.debt < 0 ? 'Trả dư' : 'Đang nợ'}</div>
              <div className={`text-2xl font-semibold tabular-nums ${customer.debt > 0 ? 'text-red-600' : ''}`}>
                {vnd(Math.abs(customer.debt))}
              </div>
            </div>
            {customer.debt > 0 && (
              <div className="mt-3">
                <span className="label">Thu nợ</span>
                <div className="flex gap-2">
                  <MoneyInput value={amount} onChange={setAmount} placeholder="Số tiền trả" />
                  <button className="btn-secondary shrink-0" onClick={() => setAmount(customer.debt)}>
                    Trả hết
                  </button>
                </div>
                <NeedShiftBanner className="mt-2" />
                <button
                  className="btn-primary mt-2 w-full"
                  disabled={amount <= 0 || needsShift}
                  onClick={() => void collect()}
                >
                  Xác nhận đã thu {amount > 0 ? vnd(amount) : ''}
                </button>
              </div>
            )}
            <div className="label mt-4">Sổ nợ</div>
            <div className="divide-y divide-stone-100">
              {entries?.map((e) => (
                <div key={e.id} className="flex min-h-12 items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-stone-900">
                      {e.note || (e.amount > 0 ? 'Ghi nợ' : 'Trả nợ')}
                    </span>
                    <span className="block text-stone-500">{fmtDateTime(e.at)}</span>
                  </span>
                  <span className={`font-medium tabular-nums ${e.amount > 0 ? 'text-red-600' : 'text-stone-900'}`}>
                    {e.amount > 0 ? '+' : '-'}
                    {vnd(Math.abs(e.amount))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <button type="button" className="btn-secondary w-full text-red-600" onClick={() => void remove()}>
          Xóa hội viên
        </button>
      </div>
    </Modal>
    {showCard && (
      <PrintModal
        title="Thẻ hội viên"
        shareTitle="Thẻ hội viên"
        filename={`the-hoi-vien-${customer.id.slice(0, 8)}.png`}
        render={() => renderMemberCard(customer, settings)}
        onClose={() => setShowCard(false)}
      />
    )}
    </>
  );
}
