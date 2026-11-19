import { useState } from 'react';
import { fmtDate } from '../../../src/domain/util';
import type { ExerciseKind } from '../data/exercises';
import type { ExerciseTrendPoint } from '../domain/progress';

type ChartMetric = 'best1RM' | 'maxWeight' | 'totalVolume' | 'maxReps' | 'bestSeconds' | 'totalKm';

interface ProgressChartProps {
  points: ExerciseTrendPoint[];
  kind: ExerciseKind;
}

const METRIC_OPTIONS: Record<ExerciseKind, { key: ChartMetric; label: string; unit: string }[]> = {
  weight: [
    { key: 'best1RM', label: '1RM ước tính', unit: 'kg' },
    { key: 'maxWeight', label: 'Mức tạ cao nhất', unit: 'kg' },
    { key: 'totalVolume', label: 'Tổng khối lượng', unit: 'kg' },
  ],
  reps: [{ key: 'maxReps', label: 'Số lần nhiều nhất', unit: 'lần' }],
  time: [{ key: 'bestSeconds', label: 'Thời gian lâu nhất', unit: 'giây' }],
  cardio: [
    { key: 'totalKm', label: 'Quãng đường', unit: 'km' },
    { key: 'bestSeconds', label: 'Thời gian', unit: 'phút' },
  ],
};

function readMetricValue(point: ExerciseTrendPoint, metric: ChartMetric, kind: ExerciseKind): number {
  if (kind === 'cardio' && metric === 'bestSeconds') {
    return Math.round((point.totalSeconds / 60) * 10) / 10;
  }
  return point[metric];
}

/** Biểu đồ đường SVG tự vẽ theo thời gian, vừa khung 360px không cuộn ngang. */
export function ProgressChart({ points, kind }: ProgressChartProps) {
  const options = METRIC_OPTIONS[kind];
  const [metric, setMetric] = useState<ChartMetric>(options[0].key);
  const activeOption = options.find((o) => o.key === metric) ?? options[0];
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <p className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-500">
        Chưa có dữ liệu hoàn thành cho bài này.
      </p>
    );
  }

  const values = points.map((p) => readMetricValue(p, activeOption.key, kind));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || Math.max(1, maxVal * 0.2);
  const yLow = Math.max(0, minVal - span * 0.15);
  const yHigh = maxVal + span * 0.15;
  const ySpan = yHigh - yLow || 1;

  const W = 320;
  const H = 156;
  const padL = 40;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const val = values[i];
    const y = padT + (1 - (val - yLow) / ySpan) * plotH;
    return { x, y, val, point: p };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const activeCoord =
    selectedIdx !== null && coords[selectedIdx] ? coords[selectedIdx] : coords[coords.length - 1];

  return (
    <div className="mt-3">
      {options.length > 1 && (
        <div className="no-scrollbar mb-2.5 flex gap-2 overflow-x-auto">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => {
                setMetric(o.key);
                setSelectedIdx(null);
              }}
              className={`chip ${activeOption.key === o.key ? 'chip-on' : ''}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-stone-200 bg-white p-2.5">
        <div className="mb-1 flex items-center justify-between text-xs text-stone-600">
          <span>
            {fmtDate(activeCoord.point.startedAt)}
          </span>
          <span className="font-semibold tabular-nums text-brand-700">
            {activeCoord.val.toLocaleString('vi-VN')} {activeOption.unit}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Biểu đồ ${activeOption.label}`}
        >
          {[0, 0.5, 1].map((t) => {
            const y = padT + t * plotH;
            const labelVal = Math.round((yHigh - t * ySpan) * 10) / 10;
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#e7e5e4"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#78716c"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#2563eb"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylinePoints}
            />
          )}

          {coords.map((c, idx) => {
            const isActive = c === activeCoord;
            return (
              <g
                key={c.point.workoutId}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
              >
                <circle cx={c.x} cy={c.y} r={14} fill="transparent" />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isActive ? 5 : 3.5}
                  fill={isActive ? '#1d4ed8' : '#2563eb'}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </g>
            );
          })}

          <text x={padL} y={H - 6} textAnchor="start" fontSize="10" fill="#78716c">
            {fmtDate(points[0].startedAt)}
          </text>
          {points.length > 1 && (
            <text x={W - padR} y={H - 6} textAnchor="end" fontSize="10" fill="#78716c">
              {fmtDate(points[points.length - 1].startedAt)}
            </text>
          )}
        </svg>

        {points.length === 1 && (
          <p className="mt-1 text-center text-xs text-stone-500">
            Tập thêm buổi nữa để xem đường xu hướng
          </p>
        )}
      </div>
    </div>
  );
}
