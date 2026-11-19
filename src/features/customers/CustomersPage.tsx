import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCustomers, useMemberships, useSettings } from '../../db/hooks';
import { db, type Membership } from '../../db/schema';
import { collectDebt } from '../../domain/debt';
import {
  daysLeft,
  diffDays,
  fmtShortDay,
  gymMemberSummary,
  nextPaymentDay,
  sessionsLeft,
  type MemberSummaryStatus,
} from '../../domain/membership';
import { vnd } from '../../domain/money';
import { dayKey, fmtDateTime, matches } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { createCustomer } from './CustomerPicker';
import { MEMBER_STATUS_META, MemberDetail } from './MemberDetail';

export function CustomersPage() {
  const settings = useSettings();
  if (settings.businessType === 'gym') return <GymMembersPage />;
  return <RetailCustomersPage />;
}

type MemberFilter = 'all' | 'active' | 'expiring' | 'expired';

const FILTER_OPTIONS: { id: MemberFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'active', label: 'Còn hạn' },
  { id: 'expiring', label: 'Sắp hết' },
  { id: 'expired', label: 'Hết hạn' },
];

const SORT_RANK: Record<MemberSummaryStatus, number> = {
  expiring: 0,
  active: 1,
  paused: 2,
  upcoming: 3,
  expired: 4,
  none: 5,
};

function GymMembersPage() {
  const customers = useCustomers();
  const memberships = useMemberships();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const paramFilter = searchParams.get('filter');
  const filter: MemberFilter =
    paramFilter === 'active' || paramFilter === 'expiring' || paramFilter === 'expired' ? paramFilter : 'all';

  const setFilter = (f: MemberFilter) => {
    if (f === 'all') setSearchParams({}, { replace: true });
    else setSearchParams({ filter: f }, { replace: true });
  };

  const today = dayKey(Date.now());
  const byCustomer = new Map<string, Membership[]>();
  for (const m of memberships ?? []) {
    const arr = byCustomer.get(m.customerId);
    if (arr) arr.push(m);
    else byCustomer.set(m.customerId, [m]);
  }

  const all = customers ?? [];
  const enriched = all.map((c) => ({
    customer: c,
    summary: gymMemberSummary(byCustomer.get(c.id) ?? [], today),
  }));

  const list = enriched
    .filter(({ customer: c, summary }) => {
      if (!matches(`${c.name} ${c.phone}`, q)) return false;
      if (filter === 'active') return summary.status === 'active' || summary.status === 'expiring';
      if (filter === 'expiring') return summary.status === 'expiring';
      if (filter === 'expired') return summary.status === 'expired';
      return true;
    })
    .sort((a, b) => {
      const rankDiff = SORT_RANK[a.summary.status] - SORT_RANK[b.summary.status];
      if (rankDiff !== 0) return rankDiff;
      if (a.summary.status === 'expiring' && a.summary.current && b.summary.current) {
        const aDays = a.summary.endDay
          ? Math.max(0, diffDays(today, a.summary.endDay) + 1)
          : daysLeft(a.summary.current, today);
        const bDays = b.summary.endDay
          ? Math.max(0, diffDays(today, b.summary.endDay) + 1)
          : daysLeft(b.summary.current, today);
        const dDiff = aDays - bDays;
        if (dDiff !== 0) return dDiff;
      }
      return a.customer.name.localeCompare(b.customer.name, 'vi');
    });

  return (
    <Page
      title="Hội viên"
      back="/more"
      actions={
        <button className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap" onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Thêm
        </button>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Tìm tên hoặc số điện thoại" />
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                className={`chip ${filter === opt.id ? 'chip-on' : ''}`}
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {customers && all.length === 0 && <Empty>Chưa có hội viên nào.</Empty>}
      {all.length > 0 && list.length === 0 && <Empty>Không tìm thấy.</Empty>}
      <div className="card divide-y divide-stone-100">
        {list.map(({ customer: c, summary }) => {
          const meta = MEMBER_STATUS_META[summary.status];
          const cur = summary.current;
          const subParts = [c.phone, c.level, c.debt > 0 ? `Nợ ${vnd(c.debt)}` : null].filter(Boolean);
          let detailText = '';
          if (cur) {
            const leftS = sessionsLeft(cur);
            const nextPay = nextPaymentDay(summary);
            if (leftS !== undefined) {
              detailText =
                summary.status === 'expired' && cur.endDay < today && leftS > 0
                  ? `hết ${fmtShortDay(cur.endDay)}`
                  : `còn ${leftS} buổi`;
            } else if (nextPay) {
              detailText = `Đóng tiếp ${fmtShortDay(nextPay)}`;
            } else if (cur.days !== undefined) {
              detailText = cur.endDay === today ? 'Vé ngày' : `đến ${fmtShortDay(cur.endDay)}`;
            } else {
              detailText = `đến ${fmtShortDay(summary.endDay ?? cur.endDay)}`;
            }
          }
          return (
            <button
              key={c.id}
              className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-stone-50"
              onClick={() => setViewing(c.id)}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-stone-900">{c.name}</span>
                {subParts.length > 0 && (
                  <span className="block truncate text-sm text-stone-500">{subParts.join(' · ')}</span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.cls}`}>
                  {meta.label}
                </span>
                {detailText && <span className="mt-1 text-xs text-stone-500 tabular-nums">{detailText}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {adding && <MemberForm onClose={() => setAdding(false)} />}
      {viewing && <MemberDetail customerId={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function MemberForm({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const levels = settings.memberLevels ?? [];
  const today = dayKey(Date.now());
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [level, setLevel] = useState(levels[0] ?? '');
  const [birthday, setBirthday] = useState('');

  const save = async () => {
    if (!name.trim()) return toast('Chưa nhập tên hội viên', 'error');
    await createCustomer(name, phone, {
      level: level || undefined,
      birthday: birthday || undefined,
    });
    onClose();
  };

  return (
    <Modal
      title="Thêm hội viên"
      onClose={onClose}
      footer={
        <button className="btn-primary w-full" onClick={() => void save()}>
          Lưu
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Tên hội viên">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Số điện thoại (không bắt buộc)">
          <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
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
        <Field label="Ngày sinh (không bắt buộc)">
          <input
            type="date"
            className="input"
            max={today}
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}

function RetailCustomersPage() {
  const customers = useCustomers();
  const [q, setQ] = useState('');
  const [debtOnly, setDebtOnly] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const all = customers ?? [];
  const list = all.filter((c) => matches(`${c.name} ${c.phone}`, q) && (!debtOnly || c.debt > 0));
  const totalDebt = all.reduce((s, c) => s + Math.max(0, c.debt), 0);

  return (
    <Page
      title="Khách hàng & nợ"
      back="/more"
      actions={
        <button className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap" onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Thêm
        </button>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Tìm tên hoặc số điện thoại" />
          <div className="flex items-center gap-2">
            <button className={`chip ${debtOnly ? 'chip-on' : ''}`} onClick={() => setDebtOnly(!debtOnly)}>
              Đang nợ
            </button>
            <span className="ml-auto text-sm text-stone-600">
              Tổng khách nợ: <span className="font-medium text-red-600 tabular-nums">{vnd(totalDebt)}</span>
            </span>
          </div>
        </div>
      }
    >
      {customers && all.length === 0 && <Empty>Chưa có khách hàng nào.</Empty>}
      {all.length > 0 && list.length === 0 && <Empty>Không tìm thấy.</Empty>}
      <div className="card divide-y divide-stone-100">
        {list.map((c) => (
          <button
            key={c.id}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
            onClick={() => setViewing(c.id)}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-stone-900">{c.name}</span>
              {c.phone && <span className="block text-sm text-stone-500">{c.phone}</span>}
            </span>
            {c.debt !== 0 && (
              <span className={`font-medium tabular-nums ${c.debt > 0 ? 'text-red-600' : 'text-stone-700'}`}>
                {c.debt > 0 ? vnd(c.debt) : `Dư ${vnd(-c.debt)}`}
              </span>
            )}
          </button>
        ))}
      </div>
      {adding && <CustomerForm onClose={() => setAdding(false)} />}
      {viewing && <CustomerDetail customerId={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
}

function CustomerForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const save = async () => {
    if (!name.trim()) return toast('Chưa nhập tên', 'error');
    await createCustomer(name, phone);
    onClose();
  };
  return (
    <Modal
      title="Thêm khách hàng"
      onClose={onClose}
      footer={
        <button className="btn-primary w-full" onClick={save}>
          Lưu
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Tên khách">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Số điện thoại (không bắt buộc)">
          <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function CustomerDetail({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const customer = useLiveQuery(() => db.customers.get(customerId), [customerId]);
  const entries = useLiveQuery(
    async () => (await db.debtEntries.where('customerId').equals(customerId).toArray()).sort((a, b) => b.at - a.at),
    [customerId],
  );
  const [amount, setAmount] = useState(0);
  if (!customer) return null;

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
    if (customer.debt !== 0) return toast('Khách còn nợ, chưa xóa được', 'error');
    if (!(await confirmDialog({ title: `Xóa khách “${customer.name}”?`, okText: 'Xóa', danger: true }))) return;
    await db.customers.update(customer.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    toast(`Đã xóa “${customer.name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.customers.update(customer.id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
    onClose();
  };

  const patch = (p: { name?: string; phone?: string }) => db.customers.update(customer.id, { ...p, updatedAt: Date.now() });

  return (
    <Modal title={customer.name} onClose={onClose}>
      <div className={`rounded-2xl p-4 text-center ${customer.debt > 0 ? 'bg-red-50' : 'bg-stone-100'}`}>
        <div className="text-sm text-stone-500">{customer.debt < 0 ? 'Khách trả dư' : 'Đang nợ'}</div>
        <div className={`text-3xl font-semibold tabular-nums ${customer.debt > 0 ? 'text-red-600' : ''}`}>
          {vnd(Math.abs(customer.debt))}
        </div>
      </div>

      {customer.debt > 0 && (
        <div className="mt-4">
          <span className="label">Thu nợ</span>
          <div className="flex gap-2">
            <MoneyInput value={amount} onChange={setAmount} placeholder="Số tiền khách trả" />
            <button className="btn-secondary shrink-0" onClick={() => setAmount(customer.debt)}>
              Trả hết
            </button>
          </div>
          <button className="btn-primary mt-2 w-full" disabled={amount <= 0} onClick={collect}>
            Xác nhận đã thu {amount > 0 ? vnd(amount) : ''}
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Field label="Tên">
          <input className="input" defaultValue={customer.name} onBlur={(e) => e.target.value.trim() && patch({ name: e.target.value.trim() })} />
        </Field>
        <Field label="Số điện thoại">
          <input className="input" inputMode="tel" defaultValue={customer.phone} onBlur={(e) => patch({ phone: e.target.value.trim() })} />
        </Field>
      </div>

      <div className="label mt-6">Sổ nợ</div>
      {entries?.length === 0 && <p className="text-sm text-stone-500">Chưa có ghi nợ nào.</p>}
      <div className="divide-y divide-stone-100">
        {entries?.map((e) => (
          <div key={e.id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-stone-900">{e.note || (e.amount > 0 ? 'Ghi nợ' : 'Trả nợ')}</span>
              <span className="block text-stone-500">{fmtDateTime(e.at)}</span>
            </span>
            <span className={`font-medium tabular-nums ${e.amount > 0 ? 'text-red-600' : 'text-stone-900'}`}>
              {e.amount > 0 ? '+' : '-'}
              {vnd(Math.abs(e.amount))}
            </span>
          </div>
        ))}
      </div>

      <button className="btn-secondary mt-6 w-full text-red-600" onClick={remove}>
        Xóa khách hàng
      </button>
    </Modal>
  );
}
