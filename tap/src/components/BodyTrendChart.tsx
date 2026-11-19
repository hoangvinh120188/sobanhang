import { useState } from 'react';
import type { BodyMetric } from '../db';
import { formatDayKeyVi, formatDecimalVi, getBodyTrend, type BodyTrendField } from '../domain/body';

const METRIC_OPTIONS: { key: BodyTrendField; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Cân nặng', unit: 'kg' },
  { key: 'bodyFatPct', label: 'Mỡ cơ thể', unit: '%' },
  { key: 'waistCm', label: 'Vòng eo', unit: 'cm' },
];

export function BodyTrendChart({ metrics }: { metrics: BodyMetric[] }) {
  const [field, setField] = useState<BodyTrendField>('weightKg');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const option = METRIC_OPTIONS.find((o) => o.key === field) ?? METRIC_OPTIONS[0];
  const points = getBodyTrend(metrics, field);

  const W = 320;
  const H = 156;
  const padL = 40;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const renderChart = () => {
    if (points.length === 0) {
      return (
        <p className="rounded-xl bg-stone-50 p-3 text-sm text-stone-500">
          Chưa có dữ liệu {option.label.toLowerCase()} để vẽ biểu đồ.
        </p>
      );
    }

    const values = points.map((p) => p.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal || Math.max(1, maxVal * 0.1);
    const yLow = Math.max(0, minVal - span * 0.2);
    const yHigh = maxVal + span * 0.2;
    const ySpan = yHigh - yLow || 1;

    const coords = points.map((p, i) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
      const y = padT + (1 - (p.value - yLow) / ySpan) * plotH;
      return { x, y, point: p };
    });

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const activeCoord =
      selectedIdx !== null && coords[selectedIdx] ? coords[selectedIdx] : coords[coords.length - 1];

    return (
      <div className="rounded-xl border border-stone-200 bg-white p-2.5">
        <div className="mb-1 flex items-center justify-between text-xs text-stone-600">
          <span>{formatDayKeyVi(activeCoord.point.dayKey)}</span>
          <span className="font-semibold tabular-nums text-brand-700">
            {formatDecimalVi(activeCoord.point.value)} {option.unit}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Biểu đồ ${option.label}`}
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
                <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#78716c">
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
                key={c.point.id}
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
            {formatDayKeyVi(points[0].dayKey)}
          </text>
          {points.length > 1 && (
            <text x={W - padR} y={H - 6} textAnchor="end" fontSize="10" fill="#78716c">
              {formatDayKeyVi(points[points.length - 1].dayKey)}
            </text>
          )}
        </svg>

        {points.length === 1 && (
          <p className="mt-1 text-center text-xs text-stone-500">
            Nhập thêm ngày khác để xem đường xu hướng
          </p>
        )}
      </div>
    );
  };

  return (
    <section className="card p-3.5">
      <h2 className="text-base font-semibold text-stone-900">Biểu đồ theo thời gian</h2>
      <div className="no-scrollbar my-2.5 flex gap-2 overflow-x-auto">
        {METRIC_OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => {
              setField(o.key);
              setSelectedIdx(null);
            }}
            className={`chip ${field === o.key ? 'chip-on' : ''}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {renderChart()}
    </section>
  );
}
