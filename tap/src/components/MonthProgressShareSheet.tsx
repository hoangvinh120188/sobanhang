import { useEffect, useMemo, useRef, useState } from 'react';
import { canvasToBlob, downloadBlob, shareCanvas } from '../../../src/printing/share';
import { toast, toastError } from '../../../src/ui/dialogs';
import type { Exercise } from '../db';
import {
  formatMonthLabelVi,
  recentMonthKeys,
  summarizeMonthProgress,
} from '../domain/monthProgress';
import {
  useBodyMetrics,
  useCompletedWorkouts,
  useExercises,
  useTapSettings,
} from '../hooks/useTapData';
import { renderMonthProgressImage } from '../lib/progressImage';
import { TapIcon } from './TapIcon';

export function MonthProgressShareSheet({ onClose }: { onClose: () => void }) {
  const settings = useTapSettings();
  const workouts = useCompletedWorkouts() ?? [];
  const bodyMetrics = useBodyMetrics() ?? [];
  const exercises = useExercises() ?? [];

  const months = useMemo(() => recentMonthKeys(Date.now(), 6), []);
  const [monthKey, setMonthKey] = useState(months[0]);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const summary = useMemo(
    () =>
      summarizeMonthProgress({
        monthKey,
        workouts,
        bodyMetrics,
        resolveExercise: (id) => {
          const ex = exerciseMap.get(id);
          return { name: ex?.name ?? 'Bài tập', kind: ex?.kind ?? 'weight' };
        },
      }),
    [monthKey, workouts, bodyMetrics, exerciseMap],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const canvas = await renderMonthProgressImage(summary, settings?.userName);
        if (cancelled) return;
        canvasRef.current = canvas;
        setPreviewUrl(canvas.toDataURL('image/png'));
      } catch {
        if (!cancelled) setPreviewUrl('');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [summary, settings?.userName]);

  const handleShare = async () => {
    setBusy(true);
    try {
      const canvas =
        canvasRef.current ?? (await renderMonthProgressImage(summary, settings?.userName));
      const res = await shareCanvas(
        canvas,
        `tien-do-${summary.monthKey}.png`,
        `Tiến độ tập tháng ${summary.monthLabel}`,
      );
      if (res === 'downloaded') toast('Đã tải ảnh tiến độ về máy');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const canvas =
        canvasRef.current ?? (await renderMonthProgressImage(summary, settings?.userName));
      const blob = await canvasToBlob(canvas);
      downloadBlob(blob, `tien-do-${summary.monthKey}.png`);
      toast('Đã lưu ảnh tiến độ vào máy');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-progress-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <h2 id="share-progress-title" className="text-lg font-semibold text-stone-900">
            Chia sẻ tiến độ tháng
          </h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Đóng">
            <TapIcon name="x" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div>
            <label htmlFor="progress-month-select" className="label">
              Chọn tháng
            </label>
            <select
              id="progress-month-select"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="input"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  Tháng {formatMonthLabelVi(m)}
                </option>
              ))}
            </select>
          </div>

          {previewUrl ? (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-50">
              <img
                src={previewUrl}
                alt={`Ảnh tiến độ tháng ${summary.monthLabel}`}
                className="block h-auto w-full"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 text-center text-sm text-stone-500">
              Đang tạo ảnh tiến độ...
            </div>
          )}
        </div>

        <div className="bottom-bar space-y-2">
          <button
            type="button"
            disabled={busy || !previewUrl}
            onClick={handleShare}
            className="btn-primary w-full"
          >
            <TapIcon name="share" size={20} />
            Chia sẻ qua Zalo / ứng dụng
          </button>
          <button
            type="button"
            disabled={busy || !previewUrl}
            onClick={handleDownload}
            className="btn-secondary w-full"
          >
            <TapIcon name="download" size={20} />
            Tải ảnh về máy
          </button>
        </div>
      </div>
    </div>
  );
}
