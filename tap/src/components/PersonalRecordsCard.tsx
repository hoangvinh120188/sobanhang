/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

import { fmtDate } from '../../../src/domain/util';
import type { ExerciseKind } from '../data/exercises';
import type { ExerciseRecords } from '../domain/progress';
import { TapIcon } from './TapIcon';

interface PersonalRecordsCardProps {
  records: ExerciseRecords;
  kind: ExerciseKind;
}

export function PersonalRecordsCard({ records, kind }: PersonalRecordsCardProps) {
  const items: { label: string; value: string; sub?: string }[] = [];

  if (kind === 'weight') {
    if (records.maxWeight) {
      items.push({
        label: 'Nặng nhất',
        value: `${records.maxWeight.value} kg`,
        sub: `${records.maxWeight.reps ?? 0} lần · ${fmtDate(records.maxWeight.at)}`,
      });
    }
    if (records.max1RM) {
      items.push({
        label: '1RM ước tính',
        value: `${records.max1RM.value} kg`,
        sub: `${records.max1RM.kg ?? 0}×${records.max1RM.reps ?? 0} · ${fmtDate(records.max1RM.at)}`,
      });
    }
    if (records.maxReps) {
      items.push({
        label: 'Nhiều lần nhất',
        value: `${records.maxReps.value} lần`,
        sub: `${records.maxReps.kg ? `${records.maxReps.kg} kg · ` : ''}${fmtDate(records.maxReps.at)}`,
      });
    }
    if (records.maxSetVolume) {
      items.push({
        label: 'Khối lượng 1 hiệp',
        value: `${records.maxSetVolume.value.toLocaleString('vi-VN')} kg`,
        sub: `${records.maxSetVolume.kg ?? 0}×${records.maxSetVolume.reps ?? 0} · ${fmtDate(records.maxSetVolume.at)}`,
      });
    }
  } else if (kind === 'reps') {
    if (records.maxReps) {
      items.push({
        label: 'Nhiều lần nhất',
        value: `${records.maxReps.value} lần`,
        sub: fmtDate(records.maxReps.at),
      });
    }
  } else if (kind === 'time') {
    if (records.maxSeconds) {
      items.push({
        label: 'Giữ lâu nhất',
        value: `${records.maxSeconds.value} giây`,
        sub: fmtDate(records.maxSeconds.at),
      });
    }
  } else if (kind === 'cardio') {
    if (records.maxKm) {
      items.push({
        label: 'Xa nhất',
        value: `${records.maxKm.value} km`,
        sub: fmtDate(records.maxKm.at),
      });
    }
    if (records.maxSeconds) {
      items.push({
        label: 'Lâu nhất',
        value: `${Math.round((records.maxSeconds.value / 60) * 10) / 10} phút`,
        sub: fmtDate(records.maxSeconds.at),
      });
    }
  }

  if (items.length === 0) return null;

  return (
    <div className="mt-3">
      <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-stone-800">
        <TapIcon name="trophy" size={16} className="text-brand-600" />
        <span>Kỷ lục cá nhân</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div
            key={it.label}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2"
          >
            <div className="text-xs text-stone-500">{it.label}</div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-stone-900">
              {it.value}
            </div>
            {it.sub && <div className="text-[11px] text-stone-500">{it.sub}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
