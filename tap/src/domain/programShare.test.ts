import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { buildTemplateProgramRows } from '../data/programTemplates';
import {
  buildProgramShareUrl,
  decodeSharedProgram,
  encodeSharedProgram,
  extractShareTokenFromQr,
  MAX_SHARE_TOKEN_LENGTH,
} from './programShare';

const knownIds = new Set(EXERCISES.map((e) => e.id));

describe('mã hóa & giải mã giáo trình chia sẻ (QR / link)', () => {
  it('mã hóa và giải mã lại đúng thông tin giáo trình, không có dữ liệu cá nhân', async () => {
    const ppl = buildTemplateProgramRows(1000).find((p) => p.id === 'tpl-push-pull-legs')!;
    const token = await encodeSharedProgram(ppl);
    expect(token.length).toBeGreaterThan(20);
    expect(token.length).toBeLessThan(1500);
    expect(/^[A-Za-z0-9_-]+$/.test(token)).toBe(true);

    const decoded = await decodeSharedProgram(token, knownIds);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.droppedExerciseCount).toBe(0);
    expect(decoded.program.name).toBe(ppl.name);
    expect(decoded.program.days).toHaveLength(3);
    expect(decoded.program.days[0].name).toBe('Đẩy');
    expect(decoded.program.days[0].exercises).toHaveLength(5);
    expect(decoded.program.days[0].exercises[0]).toEqual({
      exerciseId: 'Barbell_Bench_Press_-_Medium_Grip',
      targetSets: 3,
      targetReps: 8,
      restSeconds: 120,
    });
    // Các ngày được cấp id mới hoàn toàn, không dính id của người gửi
    expect(decoded.program.days[0].id).not.toBe(ppl.days[0].id);
  });

  it('bỏ qua các bài tập không có trong thư viện hiện tại', async () => {
    const token = await encodeSharedProgram({
      name: 'Giáo trình hỗn hợp',
      days: [
        {
          id: 'd1',
          name: 'Ngày 1',
          exercises: [
            { exerciseId: 'Barbell_Squat', targetSets: 3, targetReps: 8, restSeconds: 90 },
            { exerciseId: 'Bai_Tu_Tao_Khong_Ton_Tai', targetSets: 3, targetReps: 10, restSeconds: 60 },
          ],
        },
      ],
    });

    const decoded = await decodeSharedProgram(token, knownIds);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.droppedExerciseCount).toBe(1);
    expect(decoded.program.days[0].exercises).toHaveLength(1);
    expect(decoded.program.days[0].exercises[0].exerciseId).toBe('Barbell_Squat');
  });

  it('dữ liệu hỏng / giả mạo -> trả về lỗi rõ ràng, không ném lỗi lạ', async () => {
    const badInputs = [
      '',
      '   ',
      '!!!not-base64!!!',
      'AAAA',
      'AQIDBAUGBwg', // flag=1 với bytes nén rác
      'A' + 'B'.repeat(MAX_SHARE_TOKEN_LENGTH + 10),
    ];

    for (const bad of badInputs) {
      const res = await decodeSharedProgram(bad, knownIds);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
    }

    // JSON hợp lệ nhưng thiếu ngày tập / cấu trúc sai (flag 0 = raw JSON)
    const badJsonObj = { v: 1, n: 'Test', d: [] };
    const rawJsonBytes = new TextEncoder().encode(JSON.stringify(badJsonObj));
    const framed = new Uint8Array(1 + rawJsonBytes.length);
    framed[0] = 0;
    framed.set(rawJsonBytes, 1);
    const badToken = Buffer.from(framed).toString('base64url');
    const resEmptyDays = await decodeSharedProgram(badToken, knownIds);
    expect(resEmptyDays.ok).toBe(false);

    // Toàn bộ bài tập không tồn tại -> báo lỗi
    const unknownOnlyToken = await encodeSharedProgram({
      name: 'Toàn bài lạ',
      days: [
        {
          id: 'd1',
          name: 'Ngày 1',
          exercises: [{ exerciseId: 'Unknown_Ex_1', targetSets: 3, targetReps: 10 }],
        },
      ],
    });
    const resNoMatch = await decodeSharedProgram(unknownOnlyToken, knownIds);
    expect(resNoMatch.ok).toBe(false);
  });

  it('tạo và tách link chia sẻ QR đúng chuẩn', () => {
    const url = buildProgramShareUrl('abc_123-XYZ', 'https://sobanhang.app', '/tap/');
    expect(url).toBe('https://sobanhang.app/tap/#/nhan?d=abc_123-XYZ');
    expect(extractShareTokenFromQr(url)).toBe('abc_123-XYZ');
    expect(extractShareTokenFromQr('https://sobanhang.app/tap/#/nhan?d=xyz_987-ok')).toBe('xyz_987-ok');
    expect(extractShareTokenFromQr('SBH-HV:12345')).toBeNull();
  });
});
