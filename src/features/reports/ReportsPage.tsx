import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../db/hooks';
import { db } from '../../db/schema';
import { fmt, vnd } from '../../domain/money';
import { monthKeyOf, monthRange, monthReport, summarize, summarizeGymActivity, type MonthReport } from '../../domain/report';
import { trainerMonthReport, type TrainerMonthReport } from '../../domain/trainer';
import { dayKey, endOfDay, startOfDay } from '../../domain/util';
import { renderMonthReport } from '../../printing/reportImage';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { ReportShareModal } from './ReportShareModal';

const DAY = 24 * 3600 * 1000;

type RangeId = 'today' | 'yesterday' | '7d' | 'month' | 'lastMonth';

const RANGES: { id: RangeId; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: '7d', label: '7 ngày' },
  { id: 'month', label: 'Tháng này' },
  { id: 'lastMonth', label: 'Tháng trước' },
];

function monthKeyFor(id: 'month' | 'lastMonth', now = Date.now()): string {
  const d = new Date(now);
  const target =
    id === 'lastMonth' ? new Date(d.getFullYear(), d.getMonth() - 1, 1) : new Date(d.getFullYear(), d.getMonth(), 1);
  return monthKeyOf(target.getTime());
}

function rangeOf(id: RangeId): [number, number] {
  const now = Date.now();
  const d = new Date(now);
  switch (id) {
    case 'today':
      return [startOfDay(now), endOfDay(now)];
    case 'yesterday':
      return [startOfDay(now - DAY), endOfDay(now - DAY)];
    case '7d':
      return [startOfDay(now - 6 * DAY), endOfDay(now)];
    case 'month':
      return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), endOfDay(now)];
    case 'lastMonth': {
      const { from, to } = monthRange(monthKeyFor('lastMonth', now));
      return [from, to];
    }
  }
}

function signedVnd(n: number): string {
  return n < 0 ? `-${vnd(-n)}` : vnd(n || 0);
}

/** Mọi ngày trong khoảng, kể cả ngày không bán được gì. */
function daysBetween(from: number, to: number): string[] {
  const out: string[] = [];
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  while (d.getTime() <= to) {
    out.push(dayKey(d.getTime()));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

const shortDay = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

export function ReportsPage() {
  const settings = useSettings();
  const [rangeId, setRangeId] = useState<RangeId>('today');
  const [sharingMonth, setSharingMonth] = useState<{ month: MonthReport; trainer: TrainerMonthReport | null } | null>(null);
  const isMonth = rangeId === 'month' || rangeId === 'lastMonth';
  const monthKey = useMemo(() => (isMonth ? monthKeyFor(rangeId) : ''), [isMonth, rangeId]);
  const [from, to] = useMemo(() => rangeOf(rangeId), [rangeId]);

  const isGym = settings.businessType === 'gym';

  const data = useLiveQuery(async () => {
    if (isMonth) {
      const { from: mFrom, to: mTo } = monthRange(monthKey);
      const [mr, purchases, checkIns, products, orders, trainer] = await Promise.all([
        monthReport(monthKey),
        db.purchases.where('at').between(mFrom, mTo, true, true).toArray(),
        isGym ? db.checkIns.where('at').between(mFrom, mTo, true, true).toArray() : Promise.resolve([]),
        isGym ? db.products.toArray() : Promise.resolve([]),
        isGym ? db.orders.where('paidAt').between(mFrom, mTo, true, true).toArray() : Promise.resolve([]),
        isGym ? trainerMonthReport(monthKey) : Promise.resolve(null),
      ]);
      return {
        kind: 'month' as const,
        month: mr,
        purchased: purchases.reduce((s, p) => s + p.total, 0),
        gym: isGym ? summarizeGymActivity({ checkIns, orders, products, from: mFrom, to: mTo }) : null,
        trainer,
      };
    }

    const [orders, cash, purchases, debts, checkIns, products] = await Promise.all([
      db.orders.where('paidAt').between(from, to, true, true).toArray(),
      db.cashEntries.where('at').between(from, to, true, true).toArray(),
      db.purchases.where('at').between(from, to, true, true).toArray(),
      db.debtEntries.where('at').between(from, to, true, true).toArray(),
      isGym ? db.checkIns.where('at').between(from, to, true, true).toArray() : Promise.resolve([]),
      isGym ? db.products.toArray() : Promise.resolve([]),
    ]);
    let cashIn = 0;
    let drawerOut = 0;
    let outsideOut = 0;
    for (const c of cash) {
      if (c.deletedAt) continue;
      if (c.type === 'in') cashIn += c.amount;
      else if (c.type === 'out') {
        if (c.paidFrom === 'outside') outsideOut += c.amount;
        else drawerOut += c.amount;
      }
    }
    return {
      kind: 'range' as const,
      summary: summarize(orders),
      cashIn,
      drawerOut,
      outsideOut,
      purchased: purchases.reduce((s, p) => s + p.total, 0),
      // Thu nợ là dòng trả nợ không gắn với đơn (dòng gắn đơn là huỷ đơn)
      debtCollected: debts.filter((e) => !e.deletedAt && e.amount < 0 && !e.orderId).reduce((s, e) => s - e.amount, 0),
      gym: isGym ? summarizeGymActivity({ checkIns, orders, products, from, to }) : null,
    };
  }, [isMonth, isGym, monthKey, from, to]);

  const s = data?.kind === 'month' ? data.month : data?.summary;
  const days = useMemo(() => daysBetween(from, to), [from, to]);
  const series = days.map((key) => s?.byDay.find((d) => d.dayKey === key) ?? { dayKey: key, revenue: 0, orderCount: 0 });

  return (
    <Page
      title="Báo cáo"
      toolbar={
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`chip min-h-11 ${rangeId === r.id ? 'chip-on' : ''}`}
              onClick={() => setRangeId(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      {data?.kind === 'month' && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="btn-primary w-full"
            onClick={() => setSharingMonth({ month: data.month, trainer: data.trainer })}
          >
            <Icon name="share" size={18} /> Gửi báo cáo tháng
          </button>

          <div className="card p-4">
            <div className="text-sm text-stone-500">Doanh thu · Tháng {monthRange(data.month.month).label}</div>
            <div className="text-4xl font-semibold text-brand-700 tabular-nums">{vnd(data.month.revenue)}</div>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-stone-100 pt-3">
              <Stat label="Số đơn" value={fmt(data.month.orderCount)} />
              <Stat
                label="Trung bình / đơn"
                value={vnd(data.month.orderCount ? data.month.revenue / data.month.orderCount : 0)}
              />
              <Stat label="Lãi gộp" value={signedVnd(data.month.grossProfit)} />
              <Stat label="Tổng chi phí" value={vnd(data.month.totalExpenses)} />
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-stone-100 pt-3">
              <span className="font-medium text-stone-900">Lãi thực</span>
              <span
                className={`text-2xl font-semibold tabular-nums ${data.month.netProfit >= 0 ? 'text-brand-700' : 'text-red-600'}`}
              >
                {signedVnd(data.month.netProfit)}
              </span>
            </div>
            <p className="mt-2 text-xs text-stone-500">
              Lãi gộp = doanh thu − giá vốn. Lãi thực = lãi gộp − tổng chi phí + thu khác.
            </p>
          </div>

          {data.gym && (
            <GymActivityCard gym={data.gym} checkInLabel="Lượt tập" />
          )}

          {data.trainer && <TrainerFeeCard trainer={data.trainer} />}

          {series.length > 1 && <DailyBars series={series} />}

          <div className="card p-4">
            <h2 className="mb-3 font-medium text-stone-900">Doanh thu theo nhóm</h2>
            {data.month.byCategory.length === 0 && <Empty>Chưa có doanh thu trong tháng này.</Empty>}
            <div className="flex flex-col gap-3">
              {data.month.byCategory.map((cat, i) => {
                const maxRev = Math.max(data.month.byCategory[0]?.revenue ?? 1, 1);
                return (
                  <div key={cat.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium text-stone-900">{cat.name}</span>
                      <span className="shrink-0 text-sm tabular-nums">
                        <span className="text-stone-500">{fmt(cat.qty)} · </span>
                        <span className="font-medium text-stone-900">{vnd(cat.revenue)}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-stone-100">
                      <div
                        className={`h-1.5 rounded-full ${i === 0 ? 'bg-brand-600' : 'bg-stone-900'}`}
                        style={{ width: `${cat.revenue > 0 ? Math.max(2, (cat.revenue / maxRev) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card p-4">
            <h2 className="mb-3 font-medium text-stone-900">Chi phí theo loại</h2>
            {data.month.expensesByCategory.length === 0 ? (
              <Empty>Chưa có khoản chi nào trong tháng này.</Empty>
            ) : (
              <>
                {data.month.expensesByCategory.map((exp) => (
                  <div key={exp.category} className="flex items-baseline justify-between gap-3 py-1">
                    <span className="min-w-0">
                      <span className="text-stone-800">{exp.category}</span>
                      {exp.outside > 0 && (
                        <span className="ml-1.5 text-xs text-stone-500">
                          ({exp.outside === exp.amount ? 'chủ trả ngoài' : `ngoài ${vnd(exp.outside)}`})
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-medium text-stone-900 tabular-nums">{vnd(exp.amount)}</span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
                  <span>Tổng chi phí</span>
                  <span className="tabular-nums">{vnd(data.month.totalExpenses)}</span>
                </div>
                {data.month.outsideExpenses > 0 && data.month.drawerExpenses > 0 && (
                  <p className="mt-1 text-xs text-stone-500 tabular-nums">
                    Từ két: {vnd(data.month.drawerExpenses)} · Chủ trả ngoài: {vnd(data.month.outsideExpenses)}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="card p-4">
            <h2 className="mb-3 font-medium text-stone-900">Tiền vào, tiền ra</h2>
            <Line label="Bán thu tiền mặt" value={data.month.byMethod.cash} />
            <Line label="Bán thu chuyển khoản" value={data.month.byMethod.transfer} />
            {settings.modules.debt && <Line label="Bán ghi nợ (chưa thu)" value={data.month.byMethod.debt} muted />}
            {settings.modules.debt && <Line label="Thu nợ cũ" value={data.month.debtCollected} />}
            {data.month.cashIn > 0 && <Line label="Thu khác" value={data.month.cashIn} />}
            {settings.modules.stock && <Line label="Nhập hàng" value={-data.purchased} />}
            <Line label="Chi từ két" value={-data.month.drawerExpenses} />
            {data.month.outsideExpenses > 0 && (
              <Line label="Chi trả ngoài (không qua két)" value={-data.month.outsideExpenses} />
            )}
            {data.month.discount > 0 && <Line label="Đã giảm giá cho khách" value={data.month.discount} muted />}
            <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
              <span>Tiền thực còn lại</span>
              <span className="tabular-nums">
                {vnd(
                  data.month.byMethod.cash +
                    data.month.byMethod.transfer +
                    data.month.debtCollected +
                    data.month.cashIn -
                    data.purchased -
                    data.month.drawerExpenses -
                    data.month.outsideExpenses,
                )}
              </span>
            </div>
          </div>

          <TopProducts top={data.month.top} />
        </div>
      )}

      {data?.kind === 'range' && (
        <div className="flex flex-col gap-3">
          <div className="card p-4">
            <div className="text-sm text-stone-500">Doanh thu</div>
            <div className="text-4xl font-semibold text-brand-700 tabular-nums">{vnd(data.summary.revenue)}</div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-stone-100 pt-3">
              <Stat label="Số đơn" value={fmt(data.summary.orderCount)} />
              <Stat
                label="Trung bình / đơn"
                value={vnd(data.summary.orderCount ? data.summary.revenue / data.summary.orderCount : 0)}
              />
              <Stat label="Lãi gộp" value={vnd(data.summary.profit)} />
            </div>
            <p className="mt-2 text-xs text-stone-500">
              Lãi gộp = doanh thu − giá vốn hàng đã bán. Món chưa nhập giá vốn được tính vốn bằng 0.
            </p>
          </div>

          {data.gym && (
            <GymActivityCard
              gym={data.gym}
              checkInLabel={rangeId === 'today' ? 'Lượt tập hôm nay' : 'Lượt tập'}
            />
          )}

          {series.length > 1 && <DailyBars series={series} />}

          <div className="card p-4">
            <h2 className="mb-3 font-medium text-stone-900">Tiền vào, tiền ra</h2>
            <Line label="Bán thu tiền mặt" value={data.summary.byMethod.cash} />
            <Line label="Bán thu chuyển khoản" value={data.summary.byMethod.transfer} />
            {settings.modules.debt && <Line label="Bán ghi nợ (chưa thu)" value={data.summary.byMethod.debt} muted />}
            {settings.modules.debt && <Line label="Thu nợ cũ" value={data.debtCollected} />}
            {data.cashIn > 0 && <Line label="Thu khác" value={data.cashIn} />}
            {settings.modules.stock && <Line label="Nhập hàng" value={-data.purchased} />}
            <Line label="Chi từ két" value={-data.drawerOut} />
            {data.outsideOut > 0 && <Line label="Chi trả ngoài (không qua két)" value={-data.outsideOut} />}
            {data.summary.discount > 0 && <Line label="Đã giảm giá cho khách" value={data.summary.discount} muted />}
            <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
              <span>Tiền thực còn lại</span>
              <span className="tabular-nums">
                {vnd(
                  data.summary.byMethod.cash +
                    data.summary.byMethod.transfer +
                    data.debtCollected +
                    data.cashIn -
                    data.purchased -
                    data.drawerOut -
                    data.outsideOut,
                )}
              </span>
            </div>
          </div>

          <TopProducts top={data.summary.top} />
        </div>
      )}

      {sharingMonth && (
        <ReportShareModal
          title={`Báo cáo tháng ${monthRange(sharingMonth.month.month).label}`}
          filename={`bao-cao-thang-${sharingMonth.month.month}.png`}
          shareTitle={`Báo cáo tháng ${monthRange(sharingMonth.month.month).label}`}
          shareLabel="Gửi báo cáo tháng"
          render={() => renderMonthReport(sharingMonth.month, settings, sharingMonth.trainer)}
          onClose={() => setSharingMonth(null)}
        />
      )}
    </Page>
  );
}

function TopProducts({ top }: { top: { name: string; qty: number; revenue: number }[] }) {
  return (
    <div className="card p-4">
      <h2 className="mb-3 font-medium text-stone-900">Món bán chạy</h2>
      {top.length === 0 && <Empty>Chưa bán được món nào trong khoảng này.</Empty>}
      <div className="flex flex-col gap-3">
        {top.slice(0, 10).map((p, i) => (
          <div key={p.name}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-medium text-stone-900">{p.name}</span>
              <span className="shrink-0 text-sm tabular-nums">
                <span className="text-stone-500">{fmt(p.qty)} · </span>
                <span className="font-medium text-stone-900">{vnd(p.revenue)}</span>
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-stone-100">
              <div
                className={`h-1.5 rounded-full ${i === 0 ? 'bg-brand-600' : 'bg-stone-900'}`}
                style={{ width: `${Math.max(2, (p.revenue / top[0].revenue) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GymActivityCard({
  gym,
  checkInLabel,
}: {
  gym: { checkInCount: number; dayPassQty: number; dayPassRevenue: number };
  checkInLabel: string;
}) {
  return (
    <div className="card p-4">
      <h2 className="mb-3 font-medium text-stone-900">Hoạt động phòng tập</h2>
      <div className="grid grid-cols-2 gap-3">
        <Stat label={checkInLabel} value={fmt(gym.checkInCount)} />
        <Stat label="Vé ngày bán được" value={`${fmt(gym.dayPassQty)} vé · ${vnd(gym.dayPassRevenue)}`} />
      </div>
    </div>
  );
}

function TrainerFeeCard({ trainer }: { trainer: TrainerMonthReport }) {
  const rows = trainer.trainers.filter((t) => t.sessionCount > 0 || t.paidFee > 0);
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-medium text-stone-900">Tiền công PT</h2>
        <Link
          to="/pt"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-700"
        >
          Chi tiết
        </Link>
      </div>
      {rows.length === 0 ? (
        <Empty>Chưa có buổi PT nào trong tháng này.</Empty>
      ) : (
        <>
          <div className="divide-y divide-stone-100">
            {rows.map((t) => (
              <div key={t.trainer.id} className="flex items-baseline justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div className="truncate font-medium text-stone-900">{t.trainer.name}</div>
                  <div className="text-xs text-stone-500 tabular-nums">
                    {fmt(t.sessionCount)} buổi
                    {t.paidFee > 0 && ` · Đã trả ${vnd(t.paidFee)} · Còn ${vnd(t.remainingFee)}`}
                  </div>
                </div>
                <span className="shrink-0 font-medium text-stone-900 tabular-nums">{vnd(t.totalFee)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
            <span>Tổng tiền công PT</span>
            <span className="tabular-nums">{vnd(trainer.totalFee)}</span>
          </div>
          {trainer.totalPaid > 0 && (
            <p className="mt-1 text-xs text-stone-500 tabular-nums">
              Đã trả: {vnd(trainer.totalPaid)} · Còn phải trả: {vnd(trainer.totalRemaining)}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="font-medium text-stone-900 tabular-nums">{value}</div>
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className={`flex justify-between py-1 ${muted ? 'text-stone-500' : ''}`}>
      <span>{label}</span>
      {/* value || 0: tránh hiện "-0đ" khi giá trị là -0 */}
      <span className="tabular-nums">{value < 0 ? `-${vnd(-value)}` : vnd(value || 0)}</span>
    </div>
  );
}

/** Cột doanh thu theo ngày. Chạm hoặc rê vào cột để xem số của ngày đó. */
function DailyBars({ series }: { series: { dayKey: string; revenue: number; orderCount: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...series.map((d) => d.revenue), 1);
  const best = series.reduce((b, d, i) => (d.revenue > series[b].revenue ? i : b), 0);
  const shown = series[active ?? best];
  // Chỉ ghi nhãn vài ngày để không chồng chữ
  const step = Math.ceil(series.length / 6);

  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium text-stone-900">Doanh thu theo ngày</h2>
        <span className="text-sm text-stone-600 tabular-nums">
          {shortDay(shown.dayKey)}: <span className="font-medium text-stone-900">{vnd(shown.revenue)}</span> · {shown.orderCount} đơn
        </span>
      </div>
      <div className="mt-3 flex h-36 items-end gap-0.5 border-b border-stone-300" onMouseLeave={() => setActive(null)}>
        {series.map((d, i) => (
          <button
            key={d.dayKey}
            type="button"
            className="group flex h-full min-w-0 flex-1 items-end"
            aria-label={`${shortDay(d.dayKey)}: ${vnd(d.revenue)}, ${d.orderCount} đơn`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
          >
            <span
              className={`mx-auto w-full max-w-6 rounded-t transition-colors duration-150 ${i === (active ?? best) ? 'bg-brand-600' : 'bg-stone-300'}`}
              style={{ height: d.revenue > 0 ? `${Math.max(2, (d.revenue / max) * 100)}%` : 0 }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-xs text-stone-500">
        {series.map((d, i) => (
          <span key={d.dayKey} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">
            {i % step === 0 ? shortDay(d.dayKey) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
