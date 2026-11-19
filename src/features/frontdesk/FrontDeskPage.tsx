import { useMemo, useState } from 'react';
import {
  useCustomers,
  useDayCheckIns,
  useMemberships,
  useProducts,
  useSettings,
  useTrainers,
} from '../../db/hooks';
import { db, type CheckIn, type Customer, type Membership, type Order, type Trainer } from '../../db/schema';
import { checkIn, CheckInError, parseMemberQr, undoCheckIn } from '../../domain/checkin';
import {
  fmtDay,
  fmtShortDay,
  gymMemberSummary,
  isDayPlan,
  nextPaymentDay,
  sessionsLeft,
  type MemberSummaryStatus,
} from '../../domain/membership';
import { vnd } from '../../domain/money';
import { pickPtMembership, recordPtSession } from '../../domain/trainer';
import { dayKey, fmtTime } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, SearchBox } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { createCustomer } from '../customers/CustomerPicker';
import { MEMBER_STATUS_META, MemberDetail } from '../customers/MemberDetail';
import { BarcodeScanner, qrScannerSupported } from '../pos/BarcodeScanner';
import { ReceiptModal } from '../pos/ReceiptModal';
import { canShowCheckIn, dueMembersList, filterMembers } from './frontdesk';
import { FrontDeskPayModal } from './FrontDeskPayModal';

export function FrontDeskPage() {
  const settings = useSettings();
  const customers = useCustomers() ?? [];
  const memberships = useMemberships() ?? [];
  const products = useProducts() ?? [];
  const trainers = useTrainers() ?? [];
  const today = dayKey(Date.now());
  const todayCheckIns = useDayCheckIns(today) ?? [];

  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [addingQuery, setAddingQuery] = useState<string | null>(null);
  const [viewingDetailId, setViewingDetailId] = useState<string | null>(null);
  const [payState, setPayState] = useState<{ mode: 'day' | 'plan'; customer: Customer } | null>(null);
  const [noPlanPrompt, setNoPlanPrompt] = useState<{ customer: Customer; status: MemberSummaryStatus } | null>(null);
  const [ptPrompt, setPtPrompt] = useState<{ customer: Customer; plan: Membership } | null>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [ptBusy, setPtBusy] = useState(false);

  const customerById = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const membershipById = useMemo(() => new Map(memberships.map((m) => [m.id, m])), [memberships]);
  const trainerById = useMemo(() => new Map(trainers.map((t) => [t.id, t])), [trainers]);
  const activeTrainers = useMemo(() => trainers.filter((t) => t.active), [trainers]);
  const membershipsByCustomer = useMemo(() => {
    const map = new Map<string, Membership[]>();
    for (const m of memberships) {
      const arr = map.get(m.customerId);
      if (arr) arr.push(m);
      else map.set(m.customerId, [m]);
    }
    return map;
  }, [memberships]);

  const dayPassProducts = useMemo(
    () => products.filter((p) => !!p.plan && isDayPlan(p.plan)),
    [products],
  );
  const regularPlanProducts = useMemo(
    () => products.filter((p) => !!p.plan && !isDayPlan(p.plan)),
    [products],
  );

  const selectedCustomer = selectedId ? (customerById.get(selectedId) ?? null) : null;
  const selectedMemberships = selectedCustomer ? (membershipsByCustomer.get(selectedCustomer.id) ?? []) : [];
  const selectedSummary = useMemo(
    () => gymMemberSummary(selectedMemberships, today),
    [selectedMemberships, today],
  );
  const activePtPlan = useMemo(
    () => (selectedCustomer ? pickPtMembership(selectedMemberships, today) : undefined),
    [selectedCustomer, selectedMemberships, today],
  );

  const trimmedQuery = q.trim();
  const matchedMembers = useMemo(
    () => (trimmedQuery ? filterMembers(customers, trimmedQuery) : []),
    [customers, trimmedQuery],
  );
  const dueList = useMemo(
    () => dueMembersList(customers, memberships, today),
    [customers, memberships, today],
  );

  const showExactAdd =
    trimmedQuery.length > 0 &&
    !parseMemberQr(trimmedQuery) &&
    !customers.some((c) => c.name.toLowerCase() === trimmedQuery.toLowerCase());

  const showCheckInsSection = !!settings.gymCheckIn || todayCheckIns.length > 0;

  const handleQrDetect = (code: string) => {
    setScanning(false);
    const id = parseMemberQr(code);
    if (!id) {
      toast('Mã QR không phải thẻ hội viên', 'error');
      return;
    }
    const found = customerById.get(id);
    if (!found) {
      toast('Không tìm thấy hội viên của thẻ này', 'error');
      return;
    }
    setQ('');
    setSelectedId(found.id);
  };

  const onSearchEnter = () => {
    if (!trimmedQuery) return;
    const qrId = parseMemberQr(trimmedQuery);
    if (qrId) {
      const found = customerById.get(qrId);
      if (found) {
        setSelectedId(found.id);
        setQ('');
      } else {
        toast('Không tìm thấy hội viên của thẻ này', 'error');
      }
      return;
    }
    if (matchedMembers.length === 1) {
      setSelectedId(matchedMembers[0].id);
      setQ('');
    }
  };

  const reportCheckInSuccess = async (ci: CheckIn) => {
    if (ci.usedSession && ci.membershipId) {
      const m = await db.memberships.get(ci.membershipId);
      const left = m ? sessionsLeft(m) : undefined;
      toast(left !== undefined ? `Đã điểm danh · còn ${left} buổi` : 'Đã điểm danh');
    } else {
      toast('Đã điểm danh');
    }
  };

  const handleCheckIn = async (c: Customer, status: MemberSummaryStatus) => {
    if (checkInBusy) return;
    setCheckInBusy(true);
    try {
      const ci = await checkIn(c.id, today);
      await reportCheckInSuccess(ci);
    } catch (e) {
      if (e instanceof CheckInError) {
        if (e.code === 'already-today') {
          const ok = await confirmDialog({
            title: 'Hội viên đã điểm danh hôm nay',
            message: 'Điểm danh thêm lần nữa và trừ thêm 1 buổi?',
            okText: 'Vẫn điểm danh',
          });
          if (ok) {
            try {
              const ci = await checkIn(c.id, today, { force: true });
              await reportCheckInSuccess(ci);
            } catch (err) {
              toastError(err);
            }
          }
        } else if (e.code === 'no-plan') {
          setNoPlanPrompt({ customer: c, status });
        }
      } else {
        toastError(e);
      }
    } finally {
      setCheckInBusy(false);
    }
  };

  const forceCheckInNoPlan = async (c: Customer) => {
    setNoPlanPrompt(null);
    if (checkInBusy) return;
    setCheckInBusy(true);
    try {
      await checkIn(c.id, today, { force: true });
      toast('Đã điểm danh');
    } catch (e) {
      toastError(e);
    } finally {
      setCheckInBusy(false);
    }
  };

  const handleUndoCheckIn = async (ci: CheckIn, memberName?: string) => {
    const ok = await confirmDialog({
      title: ci.trainerId
        ? `Huỷ buổi PT${memberName ? ` của ${memberName}` : ''}?`
        : `Huỷ lượt điểm danh${memberName ? ` của ${memberName}` : ''}?`,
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

  const reportPtSuccess = async (ci: CheckIn) => {
    if (ci.membershipId) {
      const m = await db.memberships.get(ci.membershipId);
      const left = m ? sessionsLeft(m) : undefined;
      toast(left !== undefined ? `Đã ghi buổi PT · còn ${left} buổi` : 'Đã ghi buổi PT');
    } else {
      toast('Đã ghi buổi PT');
    }
  };

  const handleRecordPt = async (customer: Customer, trainerId: string) => {
    if (ptBusy) return;
    setPtBusy(true);
    try {
      const ci = await recordPtSession(customer.id, trainerId, today);
      setPtPrompt(null);
      await reportPtSuccess(ci);
    } catch (e) {
      if (e instanceof CheckInError) {
        if (e.code === 'already-today') {
          const ok = await confirmDialog({
            title: 'Hội viên đã ghi buổi PT hôm nay',
            message: 'Ghi thêm một buổi PT nữa và trừ thêm 1 buổi?',
            okText: 'Vẫn ghi',
          });
          if (ok) {
            try {
              const ci = await recordPtSession(customer.id, trainerId, today, { force: true });
              setPtPrompt(null);
              await reportPtSuccess(ci);
            } catch (err) {
              toastError(err);
            }
          }
        } else if (e.code === 'no-pt-plan') {
          setPtPrompt(null);
          toast('Hội viên chưa có gói PT còn buổi', 'error');
        }
      } else {
        toastError(e);
      }
    } finally {
      setPtBusy(false);
    }
  };

  return (
    <Page
      title="Lễ tân"
      toolbar={
        <div className="flex items-center gap-2">
          <SearchBox
            value={q}
            onChange={(val) => {
              setQ(val);
              if (selectedId) setSelectedId(null);
            }}
            placeholder="Tìm tên, số điện thoại"
            onEnter={onSearchEnter}
          />
          {qrScannerSupported() && (
            <button
              type="button"
              className="btn-secondary shrink-0 px-3 whitespace-nowrap"
              onClick={() => setScanning(true)}
            >
              <Icon name="scan" size={20} />
              <span>Quét thẻ</span>
            </button>
          )}
        </div>
      }
    >
      {selectedCustomer ? (
        <SelectedMemberCard
          customer={selectedCustomer}
          summary={selectedSummary}
          activePtPlan={activePtPlan}
          ptTrainerName={activePtPlan?.trainerId ? trainerById.get(activePtPlan.trainerId)?.name : undefined}
          today={today}
          showCheckIn={canShowCheckIn(selectedMemberships, selectedSummary, today, settings.gymCheckIn)}
          hasDayPass={dayPassProducts.length > 0}
          hasRegularPlan={regularPlanProducts.length > 0}
          checkInBusy={checkInBusy}
          ptBusy={ptBusy}
          onBack={() => setSelectedId(null)}
          onCheckIn={() => void handleCheckIn(selectedCustomer, selectedSummary.status)}
          onRecordPt={() => {
            if (!activePtPlan) return;
            if (activeTrainers.length === 0) {
              toast('Chưa có huấn luyện viên đang làm. Thêm ở Thêm → Huấn luyện viên', 'error');
              return;
            }
            setPtPrompt({ customer: selectedCustomer, plan: activePtPlan });
          }}
          onDayPass={() => setPayState({ mode: 'day', customer: selectedCustomer })}
          onRenewPlan={() => setPayState({ mode: 'plan', customer: selectedCustomer })}
          onOpenDetail={() => setViewingDetailId(selectedCustomer.id)}
        />
      ) : trimmedQuery ? (
        <div className="flex flex-col gap-3">
          {showExactAdd && (
            <button
              type="button"
              className={matchedMembers.length === 0 ? 'btn-primary w-full justify-start' : 'btn-secondary w-full justify-start'}
              onClick={() => setAddingQuery(trimmedQuery)}
            >
              <Icon name="plus" size={20} />
              <span className="truncate">Thêm hội viên “{trimmedQuery}”</span>
            </button>
          )}
          {matchedMembers.length > 0 ? (
            <div className="card divide-y divide-stone-100">
              {matchedMembers.map((c) => {
                const summary = gymMemberSummary(membershipsByCustomer.get(c.id) ?? [], today);
                return (
                  <MemberRow
                    key={c.id}
                    customer={c}
                    summary={summary}
                    today={today}
                    onClick={() => {
                      setSelectedId(c.id);
                      setQ('');
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <Empty>Không tìm thấy hội viên khớp “{trimmedQuery}”.</Empty>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {showCheckInsSection && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                <h2 className="font-medium text-stone-900">Hôm nay đã vào</h2>
                <span className="text-sm font-medium text-stone-500 tabular-nums">{todayCheckIns.length} lượt</span>
              </div>
              {todayCheckIns.length === 0 ? (
                <p className="px-4 py-4 text-sm text-stone-500">Chưa có lượt vào nào hôm nay.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {todayCheckIns.map((ci) => {
                    const member = customerById.get(ci.customerId);
                    const plan = ci.membershipId ? membershipById.get(ci.membershipId) : undefined;
                    const trainer = ci.trainerId ? trainerById.get(ci.trainerId) : undefined;
                    const isDayPass = plan?.days !== undefined;
                    const tag = ci.trainerId
                      ? `Buổi PT · ${trainer?.name ?? 'PT'}`
                      : isDayPass
                        ? 'Vé ngày'
                        : ci.usedSession
                          ? 'Trừ 1 buổi'
                          : plan
                            ? plan.name
                            : 'Vào không theo gói';
                    return (
                      <div key={ci.id} className="flex min-h-14 items-center gap-2 px-4 py-2">
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => member && setSelectedId(member.id)}
                        >
                          <span className="block truncate font-medium text-stone-900">
                            {member?.name ?? 'Hội viên'}
                          </span>
                          <span className="block truncate text-xs text-stone-500 tabular-nums">
                            {fmtTime(ci.at)} · {tag}
                          </span>
                        </button>
                        {!isDayPass && (
                          <button
                            type="button"
                            className="btn-ghost min-h-11 shrink-0 px-3 text-sm text-stone-600"
                            onClick={() => void handleUndoCheckIn(ci, member?.name)}
                          >
                            Huỷ
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
              <h2 className="font-medium text-stone-900">Sắp đến ngày đóng tiền</h2>
              {dueList.length > 0 && (
                <span className="text-sm font-medium text-amber-800 tabular-nums">{dueList.length}</span>
              )}
            </div>
            {dueList.length === 0 ? (
              <p className="px-4 py-4 text-sm text-stone-500">Chưa có hội viên nào sắp hết hạn.</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {dueList.map((item) => (
                  <MemberRow
                    key={item.customer.id}
                    customer={item.customer}
                    summary={item.summary}
                    today={today}
                    onClick={() => setSelectedId(item.customer.id)}
                  />
                ))}
              </div>
            )}
          </section>

          {customers.length === 0 && (
            <div className="text-center">
              <p className="mb-3 text-sm text-stone-500">Chưa có hội viên nào. Thêm hội viên đầu tiên để bắt đầu.</p>
              <button type="button" className="btn-primary" onClick={() => setAddingQuery('')}>
                <Icon name="plus" size={20} /> Thêm hội viên mới
              </button>
            </div>
          )}
        </div>
      )}

      {scanning && (
        <BarcodeScanner
          formats={['qr_code']}
          title="Quét thẻ hội viên"
          hint="Đưa mã QR trên thẻ hội viên vào giữa khung hình"
          onDetect={handleQrDetect}
          onClose={() => setScanning(false)}
        />
      )}

      {addingQuery !== null && (
        <QuickMemberModal
          initialQuery={addingQuery}
          onCreated={(c) => {
            setAddingQuery(null);
            setQ('');
            setSelectedId(c.id);
          }}
          onClose={() => setAddingQuery(null)}
        />
      )}

      {noPlanPrompt && (
        <Modal
          title={
            noPlanPrompt.status === 'paused'
              ? 'Hội viên đang bảo lưu'
              : noPlanPrompt.status === 'none'
                ? 'Hội viên chưa có gói tập'
                : 'Hội viên đã hết hạn'
          }
          onClose={() => setNoPlanPrompt(null)}
        >
          <p className="text-stone-700">
            {noPlanPrompt.status === 'paused'
              ? `${noPlanPrompt.customer.name} đang bảo lưu gói tập. Vẫn cho vào?`
              : noPlanPrompt.status === 'none'
                ? `${noPlanPrompt.customer.name} chưa có gói tập còn hạn. Vẫn cho vào?`
                : 'Hội viên đã hết hạn. Vẫn cho vào?'}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            {dayPassProducts.length > 0 && (
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() => {
                  const customer = noPlanPrompt.customer;
                  setNoPlanPrompt(null);
                  setPayState({ mode: 'day', customer });
                }}
              >
                Thu vé ngày
              </button>
            )}
            <button
              type="button"
              className={dayPassProducts.length > 0 ? 'btn-secondary w-full' : 'btn-primary w-full'}
              onClick={() => void forceCheckInNoPlan(noPlanPrompt.customer)}
            >
              Vẫn cho vào
            </button>
            <button type="button" className="btn-ghost w-full" onClick={() => setNoPlanPrompt(null)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}

      {payState && (
        <FrontDeskPayModal
          mode={payState.mode}
          customer={payState.customer}
          products={payState.mode === 'day' ? dayPassProducts : regularPlanProducts}
          memberships={membershipsByCustomer.get(payState.customer.id) ?? []}
          onClose={() => setPayState(null)}
          onPaid={(order) => {
            setPayState(null);
            setReceipt(order);
          }}
        />
      )}

      {viewingDetailId && (
        <MemberDetail customerId={viewingDetailId} onClose={() => setViewingDetailId(null)} />
      )}

      {ptPrompt && (
        <RecordPtModal
          customer={ptPrompt.customer}
          plan={ptPrompt.plan}
          trainers={activeTrainers}
          busy={ptBusy}
          onConfirm={(tId) => void handleRecordPt(ptPrompt.customer, tId)}
          onClose={() => setPtPrompt(null)}
        />
      )}

      {receipt && (
        <ReceiptModal
          order={receipt}
          title="Đã thu"
          autoPrint={settings.autoPrint ?? 'off'}
          onClose={() => setReceipt(null)}
        />
      )}
    </Page>
  );
}

function SelectedMemberCard({
  customer,
  summary,
  activePtPlan,
  ptTrainerName,
  today,
  showCheckIn,
  hasDayPass,
  hasRegularPlan,
  checkInBusy,
  ptBusy,
  onBack,
  onCheckIn,
  onRecordPt,
  onDayPass,
  onRenewPlan,
  onOpenDetail,
}: {
  customer: Customer;
  summary: ReturnType<typeof gymMemberSummary>;
  activePtPlan?: Membership;
  ptTrainerName?: string;
  today: string;
  showCheckIn: boolean;
  hasDayPass: boolean;
  hasRegularPlan: boolean;
  checkInBusy: boolean;
  ptBusy: boolean;
  onBack: () => void;
  onCheckIn: () => void;
  onRecordPt: () => void;
  onDayPass: () => void;
  onRenewPlan: () => void;
  onOpenDetail: () => void;
}) {
  const meta = MEMBER_STATUS_META[summary.status];
  const cur = summary.current;
  const nextPay = nextPaymentDay(summary);
  const leftSess = cur ? sessionsLeft(cur) : undefined;
  const chainEnd = cur ? (summary.endDay ?? cur.endDay) : undefined;
  const hasExistingMonthlyOrSession =
    cur !== undefined &&
    cur.days === undefined &&
    (summary.status === 'active' || summary.status === 'expiring' || summary.status === 'paused' || summary.status === 'upcoming');
  const ptLeft = activePtPlan ? (sessionsLeft(activePtPlan) ?? 0) : 0;
  const ptLineText = activePtPlan
    ? `Gói PT: còn ${ptLeft} buổi · ${ptTrainerName ? `PT ${ptTrainerName}` : 'Chưa chọn PT'}`
    : '';
  const hasPrimaryAction = showCheckIn || !!activePtPlan;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-ghost -ml-2 px-2 text-sm" onClick={onBack}>
          <Icon name="back" size={18} />
          <span>Tìm hội viên khác</span>
        </button>
      </div>

      <div className="card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold text-stone-900">{customer.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
              {customer.phone && (
                <a
                  href={`tel:${customer.phone.replace(/\s+/g, '')}`}
                  className="inline-flex min-h-11 items-center gap-1.5 font-medium text-brand-700 tabular-nums"
                >
                  <Icon name="phone" size={16} />
                  <span>{customer.phone}</span>
                </a>
              )}
              {customer.level && (
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                  {customer.level}
                </span>
              )}
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${meta.cls}`}>
            {meta.label}
          </span>
        </div>

        <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          {!cur || summary.status === 'none' ? (
            <div className="text-sm font-medium text-stone-700">Chưa có gói tập nào</div>
          ) : activePtPlan && cur.id === activePtPlan.id ? (
            <>
              <div className="font-medium text-stone-900">{cur.name}</div>
              <div className="mt-1 text-sm font-semibold text-brand-800 tabular-nums">{ptLineText}</div>
              <div className="mt-0.5 text-xs text-stone-600 tabular-nums">Hạn {fmtDay(cur.endDay)}</div>
            </>
          ) : (
            <>
              <div className="font-medium text-stone-900">{cur.name}</div>
              {summary.status === 'paused' && cur.pausedFrom ? (
                <div className="mt-1 text-sm text-stone-700 tabular-nums">
                  Đang bảo lưu từ {fmtShortDay(cur.pausedFrom)}
                </div>
              ) : summary.status === 'expired' ? (
                <div className="mt-1 text-sm font-medium text-red-700 tabular-nums">
                  {leftSess !== undefined && leftSess === 0
                    ? 'Đã hết số buổi'
                    : `Đã hết hạn ${fmtDay(cur.endDay)}`}
                </div>
              ) : cur.days !== undefined ? (
                <div className="mt-1 text-sm font-medium text-brand-700 tabular-nums">
                  {cur.endDay === today ? 'Vé ngày hôm nay' : `Còn hạn đến ${fmtDay(cur.endDay)}`}
                </div>
              ) : leftSess !== undefined ? (
                <div className="mt-1 text-sm font-medium text-stone-800 tabular-nums">
                  Còn {leftSess} buổi · hạn {fmtDay(cur.endDay)}
                </div>
              ) : nextPay ? (
                <div className="mt-1 text-base font-semibold text-stone-900 tabular-nums">
                  Đóng tiền tiếp: {fmtShortDay(nextPay)}{' '}
                  <span className="text-sm font-normal text-stone-600">(hết {fmtDay(chainEnd!)})</span>
                </div>
              ) : null}
            </>
          )}
        </div>

        {activePtPlan && cur?.id !== activePtPlan.id && (
          <div className="mt-2 rounded-xl border border-brand-200 bg-brand-50 p-3">
            <div className="text-sm font-semibold text-brand-800 tabular-nums">{ptLineText}</div>
            <div className="mt-0.5 text-xs text-brand-700 tabular-nums">
              {activePtPlan.name} · hạn {fmtDay(activePtPlan.endDay)}
            </div>
          </div>
        )}

        {customer.debt !== 0 && (
          <div
            className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium ${customer.debt > 0 ? 'bg-red-50 text-red-700' : 'bg-stone-100 text-stone-700'}`}
          >
            <span>{customer.debt > 0 ? 'Đang nợ' : 'Trả dư'}</span>
            <span className="tabular-nums">{vnd(Math.abs(customer.debt))}</span>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {showCheckIn && (
            <button
              type="button"
              className="btn-primary btn-lg w-full"
              disabled={checkInBusy}
              onClick={onCheckIn}
            >
              <Icon name="check" size={20} />
              <span>Điểm danh</span>
            </button>
          )}
          {activePtPlan && (
            <button
              type="button"
              className={showCheckIn ? 'btn-secondary min-h-12 w-full' : 'btn-primary btn-lg w-full'}
              disabled={ptBusy}
              onClick={onRecordPt}
            >
              <Icon name="check" size={20} />
              <span>Ghi buổi PT</span>
            </button>
          )}
          {(hasDayPass || hasRegularPlan) && (
            <div className={`grid gap-2 ${hasDayPass && hasRegularPlan ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {hasDayPass && (
                <button
                  type="button"
                  className={`${hasPrimaryAction ? 'btn-secondary' : 'btn-primary'} min-h-12 w-full px-2 text-sm sm:text-base`}
                  onClick={onDayPass}
                >
                  Thu vé ngày
                </button>
              )}
              {hasRegularPlan && (
                <button
                  type="button"
                  className={`${!hasPrimaryAction && !hasDayPass ? 'btn-primary' : 'btn-secondary'} min-h-12 w-full px-2 text-sm sm:text-base`}
                  onClick={onRenewPlan}
                >
                  {hasExistingMonthlyOrSession ? 'Gia hạn' : 'Đóng tiền gói'}
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn-ghost min-h-11 w-full" onClick={onOpenDetail}>
            Xem chi tiết
          </button>
        </div>
      </div>
    </div>
  );
}

function RecordPtModal({
  customer,
  plan,
  trainers,
  busy,
  onConfirm,
  onClose,
}: {
  customer: Customer;
  plan: Membership;
  trainers: Trainer[];
  busy: boolean;
  onConfirm: (trainerId: string) => void;
  onClose: () => void;
}) {
  const defaultTrainerId =
    plan.trainerId && trainers.some((t) => t.id === plan.trainerId) ? plan.trainerId : (trainers[0]?.id ?? '');
  const [pickedTrainerId, setPickedTrainerId] = useState(defaultTrainerId);

  return (
    <Modal
      title={`Ghi buổi PT · ${customer.name}`}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn-primary btn-lg w-full"
          disabled={busy || !pickedTrainerId}
          onClick={() => pickedTrainerId && onConfirm(pickedTrainerId)}
        >
          Ghi buổi PT
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-stone-600 tabular-nums">
          {plan.name} · còn <span className="font-semibold text-stone-900">{sessionsLeft(plan) ?? 0}</span> buổi
        </p>
        <div>
          <span className="label">Chọn huấn luyện viên dạy buổi này</span>
          <div className="flex flex-col gap-2">
            {trainers.map((t) => {
              const active = pickedTrainerId === t.id;
              const isAssigned = plan.trainerId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPickedTrainerId(t.id)}
                  className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white hover:bg-stone-50'}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-medium text-stone-900">
                      <span className="truncate">{t.name}</span>
                      {active && <Icon name="check" size={18} className="shrink-0 text-brand-700" />}
                    </span>
                    {isAssigned && <span className="block text-xs text-brand-700">PT phụ trách</span>}
                  </span>
                  <span className="shrink-0 text-sm font-medium text-stone-600 tabular-nums">
                    {vnd(t.sessionFee)}/buổi
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function MemberRow({
  customer,
  summary,
  today,
  onClick,
}: {
  customer: Customer;
  summary: ReturnType<typeof gymMemberSummary>;
  today: string;
  onClick: () => void;
}) {
  const meta = MEMBER_STATUS_META[summary.status];
  const cur = summary.current;
  const nextPay = nextPaymentDay(summary);
  const leftSess = cur ? sessionsLeft(cur) : undefined;

  let detailText = '';
  if (cur) {
    if (leftSess !== undefined) {
      detailText =
        summary.status === 'expired' && cur.endDay < today && leftSess > 0
          ? `hết ${fmtShortDay(cur.endDay)}`
          : `còn ${leftSess} buổi`;
    } else if (nextPay) {
      detailText = `Đóng tiếp ${fmtShortDay(nextPay)}`;
    } else if (cur.days !== undefined) {
      detailText = cur.endDay === today ? 'Vé ngày' : `đến ${fmtShortDay(cur.endDay)}`;
    } else {
      detailText = `đến ${fmtShortDay(summary.endDay ?? cur.endDay)}`;
    }
  }

  const subParts = [customer.phone, customer.level, customer.debt > 0 ? `Nợ ${vnd(customer.debt)}` : null].filter(
    Boolean,
  );

  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-stone-50"
      onClick={onClick}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-stone-900">{customer.name}</span>
        {subParts.length > 0 && <span className="block truncate text-sm text-stone-500">{subParts.join(' · ')}</span>}
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.cls}`}>
          {meta.label}
        </span>
        {detailText && <span className="mt-1 text-xs text-stone-600 tabular-nums">{detailText}</span>}
      </span>
    </button>
  );
}

function QuickMemberModal({
  initialQuery,
  onCreated,
  onClose,
}: {
  initialQuery: string;
  onCreated: (c: Customer) => void;
  onClose: () => void;
}) {
  const settings = useSettings();
  const levels = settings.memberLevels ?? [];
  const looksLikePhone = /^\d{8,11}$/.test(initialQuery.replace(/\s+/g, ''));
  const [name, setName] = useState(looksLikePhone ? '' : initialQuery);
  const [phone, setPhone] = useState(looksLikePhone ? initialQuery.replace(/\s+/g, '') : '');
  const [level, setLevel] = useState(levels[0] ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return toast('Chưa nhập tên hội viên', 'error');
    if (busy) return;
    setBusy(true);
    try {
      const c = await createCustomer(name, phone, { level: level || undefined });
      toast(`Đã thêm hội viên ${c.name}`);
      onCreated(c);
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Thêm hội viên"
      onClose={onClose}
      footer={
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void save()}>
          Lưu
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Tên hội viên">
          <input
            className="input"
            autoFocus={!looksLikePhone}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Số điện thoại (không bắt buộc)">
          <input
            className="input"
            inputMode="tel"
            autoFocus={looksLikePhone}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        {levels.length > 0 && (
          <Field label="Cấp độ">
            <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">Không có</option>
              {levels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
    </Modal>
  );
}
