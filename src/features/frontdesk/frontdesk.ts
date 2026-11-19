import type { Customer, Membership, OrderItem, Product } from '../../db/schema';
import { parseMemberQr } from '../../domain/checkin';
import {
  diffDays,
  gymMemberSummary,
  membershipStatus,
  nextPaymentDay,
  planPrice,
  sessionsLeft,
  type MemberSummary,
} from '../../domain/membership';
import { matches } from '../../domain/util';

export interface DueMember {
  customer: Customer;
  summary: MemberSummary;
  daysRemaining: number;
  sessionsRemaining?: number;
  nextPayDay?: string;
}

/** Lọc hội viên theo tên, SĐT (bỏ dấu, bỏ khoảng trắng SĐT) hoặc mã QR `SBH-HV:<id>`. */
export function filterMembers(customers: readonly Customer[], query: string): Customer[] {
  const active = customers.filter((c) => !c.deletedAt);
  const trimmed = query.trim();
  if (!trimmed) return active;

  const qrId = parseMemberQr(trimmed);
  if (qrId) return active.filter((c) => c.id === qrId);

  const compactQuery = trimmed.replace(/\s+/g, '');
  return active.filter((c) => {
    const compactPhone = c.phone.replace(/\s+/g, '');
    if (matches(`${c.name} ${c.phone} ${compactPhone}`, trimmed)) return true;
    return compactQuery.length >= 3 && compactPhone.includes(compactQuery);
  });
}

/** Danh sách hội viên sắp đến ngày đóng tiền / sắp hết buổi (không tính vé ngày). */
export function dueMembersList(
  customers: readonly Customer[],
  memberships: readonly Membership[],
  today: string,
): DueMember[] {
  const byCustomer = new Map<string, Membership[]>();
  for (const m of memberships) {
    if (m.deletedAt) continue;
    const arr = byCustomer.get(m.customerId);
    if (arr) arr.push(m);
    else byCustomer.set(m.customerId, [m]);
  }

  const due: DueMember[] = [];
  for (const c of customers) {
    if (c.deletedAt) continue;
    const summary = gymMemberSummary(byCustomer.get(c.id) ?? [], today);
    if (summary.status !== 'expiring' || !summary.current || summary.current.days !== undefined) continue;
    const endDay = summary.endDay ?? summary.current.endDay;
    due.push({
      customer: c,
      summary,
      daysRemaining: Math.max(0, diffDays(today, endDay) + 1),
      sessionsRemaining: sessionsLeft(summary.current),
      nextPayDay: nextPaymentDay(summary),
    });
  }

  return due.sort(
    (a, b) =>
      a.daysRemaining - b.daysRemaining ||
      (a.sessionsRemaining ?? Infinity) - (b.sessionsRemaining ?? Infinity) ||
      a.customer.name.localeCompare(b.customer.name, 'vi'),
  );
}

/** Quyết định có hiện nút Điểm danh cho hội viên ở màn Lễ tân hay không. */
export function canShowCheckIn(
  memberships: readonly Membership[],
  summary: MemberSummary,
  today: string,
  gymCheckIn?: boolean,
): boolean {
  if (gymCheckIn) return true;
  if (summary.current?.sessionsTotal !== undefined && !summary.current.pt) return true;
  return memberships.some((m) => {
    if (m.deletedAt || m.cancelledAt || m.pt || m.sessionsTotal === undefined) return false;
    const st = membershipStatus(m, today);
    return st === 'active' || st === 'expiring';
  });
}

/** Chọn cấp độ mặc định cho hội viên khi thu tiền gói ở Lễ tân. */
export function pickDefaultLevel(
  customer: Pick<Customer, 'level'>,
  memberLevels: readonly string[],
): string | undefined {
  if (memberLevels.length === 0) return undefined;
  if (customer.level && memberLevels.includes(customer.level)) return customer.level;
  return memberLevels[0];
}

/** Tạo dòng đơn hàng cho gói tập / vé ngày ở màn Lễ tân. */
export function buildPlanOrderItem(
  product: Product,
  level?: string,
  trainerId?: string,
): Omit<OrderItem, 'id'> {
  const cleanLevel = level?.trim() || undefined;
  const cleanTrainerId = product.plan?.pt ? trainerId?.trim() || undefined : undefined;
  return {
    productId: product.id,
    name: cleanLevel ? `${product.name} · ${cleanLevel}` : product.name,
    price: planPrice(product, cleanLevel),
    cost: product.cost,
    qty: 1,
    modifiers: [],
    ...(cleanLevel ? { level: cleanLevel } : {}),
    ...(cleanTrainerId ? { trainerId: cleanTrainerId } : {}),
  };
}
