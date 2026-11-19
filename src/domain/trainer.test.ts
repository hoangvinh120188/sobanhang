import { beforeEach, describe, expect, it } from 'vitest';
import { db, type Customer, type Membership, type Trainer } from '../db/schema';
import { CheckInError, undoCheckIn } from './checkin';
import {
  payTrainerFee,
  pickPtMembership,
  recordPtSession,
  saveTrainer,
  setMembershipTrainer,
  trainerMonthReport,
} from './trainer';
import { stamp } from './util';

const TODAY = '2026-11-19';

async function addMember(name = 'Anh Nam'): Promise<Customer> {
  const c: Customer = { ...stamp(1_000), name, phone: '0900000001', note: '', debt: 0 };
  await db.customers.add(c);
  return c;
}

async function addTrainer(name = 'Thầy Hùng', sessionFee = 100_000, active = true): Promise<Trainer> {
  return saveTrainer({ name, phone: '0900000002', sessionFee, active });
}

function mkPtPlan(customerId: string, over: Partial<Membership> = {}): Membership {
  return {
    ...stamp(1_000),
    customerId,
    productId: 'p-pt',
    orderId: 'o-pt',
    name: 'Gói PT 12 buổi',
    startDay: '2026-11-01',
    endDay: '2026-12-31',
    sessionsTotal: 12,
    sessionsUsed: 0,
    pt: true,
    pausedDays: 0,
    ...over,
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('recordPtSession', () => {
  it('trừ 1 buổi của gói PT và chụp trainerId + trainerFee vào checkIn', async () => {
    const c = await addMember();
    const t = await addTrainer('Thầy Hùng', 100_000);
    const ms = mkPtPlan(c.id, { trainerId: t.id });
    await db.memberships.add(ms);

    const ci = await recordPtSession(c.id, t.id, TODAY);
    expect(ci.customerId).toBe(c.id);
    expect(ci.membershipId).toBe(ms.id);
    expect(ci.usedSession).toBe(true);
    expect(ci.trainerId).toBe(t.id);
    expect(ci.trainerFee).toBe(100_000);
    expect(ci.dayKey).toBe(TODAY);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(1);
  });

  it('không có gói PT (kể cả khi có gói tháng hoặc gói buổi thường) ném lỗi no-pt-plan', async () => {
    const c = await addMember();
    const t = await addTrainer();
    await db.memberships.bulkAdd([
      {
        ...stamp(1_000),
        customerId: c.id,
        productId: 'p-m',
        orderId: 'o-m',
        name: 'Gói 1 tháng',
        startDay: '2026-11-01',
        endDay: '2026-11-30',
        sessionsUsed: 0,
        pausedDays: 0,
      },
      {
        ...stamp(1_000),
        customerId: c.id,
        productId: 'p-s',
        orderId: 'o-s',
        name: 'Gói 10 buổi',
        startDay: '2026-11-01',
        endDay: '2026-12-31',
        sessionsTotal: 10,
        sessionsUsed: 0,
        pausedDays: 0,
      },
    ]);

    await expect(recordPtSession(c.id, t.id, TODAY)).rejects.toBeInstanceOf(CheckInError);
    await expect(recordPtSession(c.id, t.id, TODAY)).rejects.toMatchObject({ code: 'no-pt-plan' });
    expect(await db.checkIns.count()).toBe(0);
  });

  it('gói PT hết buổi, hết hạn hoặc đang bảo lưu không dùng được (no-pt-plan)', async () => {
    const c1 = await addMember('Hết buổi');
    const c2 = await addMember('Hết hạn ngày');
    const c3 = await addMember('Bảo lưu');
    const t = await addTrainer();

    await db.memberships.bulkAdd([
      mkPtPlan(c1.id, { sessionsTotal: 12, sessionsUsed: 12 }),
      mkPtPlan(c2.id, { startDay: '2026-10-01', endDay: '2026-10-31', sessionsUsed: 2 }),
      mkPtPlan(c3.id, { pausedFrom: '2026-11-10', sessionsUsed: 1 }),
    ]);

    await expect(recordPtSession(c1.id, t.id, TODAY)).rejects.toMatchObject({ code: 'no-pt-plan' });
    await expect(recordPtSession(c2.id, t.id, TODAY)).rejects.toMatchObject({ code: 'no-pt-plan' });
    await expect(recordPtSession(c3.id, t.id, TODAY)).rejects.toMatchObject({ code: 'no-pt-plan' });
  });

  it('ghi buổi PT lần 2 trong ngày ném lỗi already-today; force = true ghi được và trừ thêm buổi', async () => {
    const c = await addMember();
    const t = await addTrainer();
    const ms = mkPtPlan(c.id, { trainerId: t.id });
    await db.memberships.add(ms);

    await recordPtSession(c.id, t.id, TODAY);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(1);

    await expect(recordPtSession(c.id, t.id, TODAY)).rejects.toMatchObject({
      name: 'CheckInError',
      code: 'already-today',
    });
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(1);

    const ci2 = await recordPtSession(c.id, t.id, TODAY, { force: true });
    expect(ci2.trainerId).toBe(t.id);
    expect(ci2.usedSession).toBe(true);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(2);
  });

  it('khi có nhiều gói PT còn hạn, ưu tiên gói hết hạn sớm nhất', async () => {
    const c = await addMember();
    const t = await addTrainer();
    const later = mkPtPlan(c.id, { id: 'pt-later', endDay: '2027-01-31' });
    const sooner = mkPtPlan(c.id, { id: 'pt-sooner', endDay: '2026-12-05' });
    await db.memberships.bulkAdd([later, sooner]);

    expect(pickPtMembership([later, sooner], TODAY)?.id).toBe('pt-sooner');
    const ci = await recordPtSession(c.id, t.id, TODAY);
    expect(ci.membershipId).toBe('pt-sooner');
    expect((await db.memberships.get('pt-sooner'))!.sessionsUsed).toBe(1);
    expect((await db.memberships.get('pt-later'))!.sessionsUsed).toBe(0);
  });

  it('undoCheckIn hoàn buổi cho buổi PT và cho phép ghi lại trong ngày', async () => {
    const c = await addMember();
    const t = await addTrainer();
    const ms = mkPtPlan(c.id, { trainerId: t.id });
    await db.memberships.add(ms);

    const ci = await recordPtSession(c.id, t.id, TODAY);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(1);

    await undoCheckIn(ci.id, TODAY);
    expect(typeof (await db.checkIns.get(ci.id))!.deletedAt).toBe('number');
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(0);

    const ciAgain = await recordPtSession(c.id, t.id, TODAY);
    expect(ciAgain.trainerId).toBe(t.id);
    expect((await db.memberships.get(ms.id))!.sessionsUsed).toBe(1);
  });
});

describe('trainerMonthReport & payTrainerFee', () => {
  it('tính đúng buổi 2 PT, bỏ buổi tháng trước/sau và buổi đã huỷ, giữ giá cũ khi đổi sessionFee, tính đúng đã trả / còn phải trả', async () => {
    const c1 = await addMember('Anh Minh');
    const c2 = await addMember('Chị Lan');
    const hung = await addTrainer('Thầy Hùng', 100_000);
    const mai = await addTrainer('Cô Mai', 120_000);

    const ms1 = mkPtPlan(c1.id, { startDay: '2026-10-01', endDay: '2027-01-31', sessionsTotal: 20, trainerId: hung.id });
    const ms2 = mkPtPlan(c2.id, { startDay: '2026-10-01', endDay: '2027-01-31', sessionsTotal: 20, trainerId: mai.id });
    await db.memberships.bulkAdd([ms1, ms2]);

    const prevMonthAt = new Date(2026, 9, 31, 23, 59, 59, 999).getTime();
    const nextMonthAt = new Date(2026, 11, 1, 0, 0, 0, 0).getTime();
    const novStartAt = new Date(2026, 10, 1, 0, 0, 0, 0).getTime();
    const novMid1 = new Date(2026, 10, 10, 9, 0, 0, 0).getTime();
    const novMid2 = new Date(2026, 10, 15, 18, 0, 0, 0).getTime();
    const novEndAt = new Date(2026, 10, 30, 23, 59, 59, 999).getTime();

    // Buổi tháng trước và tháng sau -> không lọt vào tháng 11
    await recordPtSession(c1.id, hung.id, { at: prevMonthAt });
    await recordPtSession(c1.id, hung.id, { at: nextMonthAt });

    // Buổi tháng 11 của Thầy Hùng: 2 buổi (100k + 100k), sau đó tăng giá lên 150k rồi dạy thêm 1 buổi (150k)
    await recordPtSession(c1.id, hung.id, { at: novStartAt });
    const ciCancelled = await recordPtSession(c2.id, hung.id, { at: novMid1 });
    await undoCheckIn(ciCancelled.id, '2026-11-10'); // huỷ buổi -> không tính vào công
    await recordPtSession(c2.id, hung.id, { at: novMid2 });

    // Đổi sessionFee của Thầy Hùng sau khi đã ghi 2 buổi ở trên -> 2 buổi cũ vẫn phải giữ 100.000đ
    await saveTrainer({ id: hung.id, name: hung.name, phone: hung.phone, sessionFee: 150_000, active: true });
    await recordPtSession(c1.id, hung.id, { at: novEndAt });

    // Cô Mai dạy 1 buổi tháng 11 (120.000đ)
    await recordPtSession(c2.id, mai.id, { at: novMid1, force: true });

    // Trả một phần công cho Thầy Hùng trong tháng 11 (200k), và trả công tháng 10 vào ngày trong tháng 11 (không được tính vào tháng 11)
    const payNov = await payTrainerFee({
      trainerId: hung.id,
      month: '2026-11',
      amount: 200_000,
      paidFrom: 'drawer',
      at: novMid2,
    });
    expect(payNov).toMatchObject({
      type: 'out',
      category: 'Lương nhân viên',
      paidFrom: 'drawer',
      amount: 200_000,
      note: 'Tiền công PT Thầy Hùng tháng 11/2026',
      trainerId: hung.id,
      payMonth: '2026-11',
    });

    await payTrainerFee({
      trainerId: hung.id,
      month: '2026-10',
      amount: 100_000,
      paidFrom: 'outside',
      at: novEndAt,
    });

    // Khoản chi bị xoá mềm không tính
    const deletedPay = await payTrainerFee({
      trainerId: mai.id,
      month: '2026-11',
      amount: 50_000,
      paidFrom: 'drawer',
      at: novMid2,
    });
    await db.cashEntries.update(deletedPay.id, { deletedAt: novMid2 + 1000 });

    const r = await trainerMonthReport('2026-11');
    expect(r.month).toBe('2026-11');
    expect(r.totalSessions).toBe(4);
    expect(r.totalFee).toBe(470_000); // Hùng: 100 + 100 + 150 = 350k; Mai: 120k
    expect(r.totalPaid).toBe(200_000);
    expect(r.totalRemaining).toBe(270_000);

    const hungRow = r.trainers.find((x) => x.trainer.id === hung.id)!;
    expect(hungRow.sessionCount).toBe(3);
    expect(hungRow.sessions.map((s) => s.fee)).toEqual([150_000, 100_000, 100_000]);
    expect(hungRow.totalFee).toBe(350_000);
    expect(hungRow.paidFee).toBe(200_000);
    expect(hungRow.remainingFee).toBe(150_000);

    const maiRow = r.trainers.find((x) => x.trainer.id === mai.id)!;
    expect(maiRow.sessionCount).toBe(1);
    expect(maiRow.totalFee).toBe(120_000);
    expect(maiRow.paidFee).toBe(0);
    expect(maiRow.remainingFee).toBe(120_000);

    // Kiểm tra tháng 10: thấy khoản trả dù trả vào tháng 11
    const rOct = await trainerMonthReport('2026-10');
    const hungOct = rOct.trainers.find((x) => x.trainer.id === hung.id)!;
    expect(hungOct.sessionCount).toBe(1);
    expect(hungOct.totalFee).toBe(100_000);
    expect(hungOct.paidFee).toBe(100_000);
    expect(hungOct.remainingFee).toBe(0);
  });

  it('setMembershipTrainer đổi PT phụ trách cho gói PT đã bán', async () => {
    const c = await addMember();
    const hung = await addTrainer('Thầy Hùng', 100_000);
    const mai = await addTrainer('Cô Mai', 120_000);
    const ms = mkPtPlan(c.id, { trainerId: hung.id });
    await db.memberships.add(ms);

    await setMembershipTrainer(ms.id, mai.id);
    expect((await db.memberships.get(ms.id))!.trainerId).toBe(mai.id);

    await setMembershipTrainer(ms.id, undefined);
    expect((await db.memberships.get(ms.id))!.trainerId).toBeUndefined();
  });
});
