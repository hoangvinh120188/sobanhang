/*
 * Adapted from Repstack (https://github.com/wulfland/Repstack)
 * Copyright (c) 2026 Repstack Contributors - MIT License
 */

import { useMemo } from 'react';
import { dayKey } from '../../../src/domain/util';
import type { Workout } from '../db';
import { getMonthCalendar } from '../domain/progress';
import { TapIcon } from './TapIcon';

interface WorkoutCalendarProps {
  workouts: Workout[];
  year: number;
  month: number;
  selectedDayKey: string | null;
  onChangeMonth: (year: number, month: number) => void;
  onSelectDay: (dayKey: string | null) => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function WorkoutCalendar({
  workouts,
  year,
  month,
  selectedDayKey,
  onChangeMonth,
  onSelectDay,
}: WorkoutCalendarProps) {
  const days = useMemo(() => getMonthCalendar(workouts, year, month), [workouts, year, month]);
  const todayKey = dayKey(Date.now());

  // Thứ Hai = 0 .. Chủ Nhật = 6
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;

  const prevMonth = () => {
    const d = new Date(year, month - 1, 1);
    onChangeMonth(d.getFullYear(), d.getMonth());
  };

  const nextMonth = () => {
    const d = new Date(year, month + 1, 1);
    onChangeMonth(d.getFullYear(), d.getMonth());
  };

  const goToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth());
    onSelectDay(null);
  };

  return (
    <section className="card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Tháng trước"
          className="btn-icon"
        >
          <TapIcon name="back" size={20} />
        </button>
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-stone-900">
            Tháng {month + 1}/{year}
          </h2>
          <button
            type="button"
            onClick={goToday}
            className="btn-ghost min-h-11 px-2.5 text-xs font-medium text-brand-700"
          >
            Hôm nay
          </button>
        </div>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Tháng sau"
          className="btn-icon"
        >
          <TapIcon name="right" size={20} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs font-medium text-stone-500">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-11" aria-hidden />
        ))}

        {days.map((item) => {
          const count = item.workouts.length;
          const isToday = item.dayKey === todayKey;
          const isSelected = item.dayKey === selectedDayKey;

          return (
            <button
              key={item.dayKey}
              type="button"
              onClick={() => {
                if (count === 0 && !isSelected) return;
                onSelectDay(isSelected ? null : item.dayKey);
              }}
              aria-label={`Ngày ${item.day}${count > 0 ? `, ${count} buổi tập` : ''}`}
              className={`flex min-h-11 flex-col items-center justify-center rounded-xl text-sm tabular-nums transition-colors duration-100 ${
                count > 0
                  ? 'bg-brand-600 font-semibold text-white'
                  : 'bg-stone-50 text-stone-600'
              } ${isToday && count === 0 ? 'border border-brand-600 font-semibold text-brand-700' : ''} ${
                isSelected ? 'ring-2 ring-stone-900 ring-offset-1' : ''
              }`}
            >
              <span>{item.day}</span>
              {count > 1 && <span className="text-[10px] leading-none">{count}b</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
