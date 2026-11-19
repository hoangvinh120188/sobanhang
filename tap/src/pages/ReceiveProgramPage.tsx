import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast, toastError } from '../../../src/ui/dialogs';
import { QrScannerSheet } from '../components/QrScannerSheet';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import type { Exercise } from '../db';
import { decodeSharedProgram, type DecodeProgramResult } from '../domain/programShare';
import {
  saveProgram,
  saveTapSettings,
  setActiveProgram,
  useExercises,
  useTapSettings,
} from '../hooks/useTapData';

export function ReceiveProgramPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const settings = useTapSettings();
  const exercises = useExercises();

  const token = searchParams.get('d') ?? '';
  const [result, setResult] = useState<DecodeProgramResult | null>(null);
  const [setAsActive, setSetAsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises ?? []) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const knownIds = useMemo(() => new Set(exerciseMap.keys()), [exerciseMap]);

  useEffect(() => {
    if (!exercises) return;
    let cancelled = false;
    (async () => {
      const decoded = await decodeSharedProgram(token, knownIds);
      if (!cancelled) setResult(decoded);
    })();
    return () => {
      cancelled = true;
    };
  }, [token, exercises, knownIds]);

  if (!exercises || !settings) return null;

  const handleSave = async () => {
    if (!result?.ok) return;
    setSaving(true);
    try {
      const saved = await saveProgram({
        name: result.program.name,
        description: result.program.description,
        days: result.program.days,
      });
      if (setAsActive) {
        await setActiveProgram(saved.id);
      }
      if (!settings.onboarded) {
        await saveTapSettings({ onboarded: true });
      }
      toast(`Đã lưu giáo trình "${saved.name}"`);
      navigate(setAsActive ? '/' : '/giao-trinh', { replace: true });
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TapPage title="Nhận giáo trình" back="/giao-trinh">
        {!result ? (
          <div className="card p-6 text-center text-sm text-stone-500">
            Đang kiểm tra dữ liệu giáo trình...
          </div>
        ) : !result.ok ? (
          <div className="card p-5 space-y-4 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <TapIcon name="x" size={24} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Không đọc được giáo trình</h2>
              <p className="mt-1 text-sm text-stone-600">{result.error}</p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="btn-primary w-full"
              >
                <TapIcon name="qr" size={18} />
                Quét QR hoặc dán link khác
              </button>
              <button
                type="button"
                onClick={() => navigate('/giao-trinh', { replace: true })}
                className="btn-secondary w-full"
              >
                Về danh sách giáo trình
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <section className="card p-4 space-y-2">
              <div className="text-xs font-semibold text-brand-700">XEM TRƯỚC GIÁO TRÌNH</div>
              <h2 className="text-xl font-semibold text-stone-900">{result.program.name}</h2>
              {result.program.description && (
                <p className="text-sm text-stone-600">{result.program.description}</p>
              )}
              <p className="text-xs text-stone-500">
                {result.program.days.length} ngày tập · Dữ liệu chỉ lưu trên máy sau khi bạn bấm Nhận giáo trình
              </p>

              {result.droppedExerciseCount > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  Đã bỏ qua {result.droppedExerciseCount} bài tập không có trong thư viện trên máy này.
                </div>
              )}
            </section>

            {result.program.days.map((day) => (
              <section key={day.id} className="card p-3.5 space-y-2">
                <h3 className="font-semibold text-stone-900">{day.name}</h3>
                {day.exercises.length === 0 ? (
                  <p className="text-xs text-stone-500">Không có bài tập nào khớp trong ngày này.</p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {day.exercises.map((ex, idx) => {
                      const info = exerciseMap.get(ex.exerciseId);
                      const target = ex.targetReps
                        ? `${ex.targetSets} hiệp × ${ex.targetReps} lần`
                        : ex.targetSeconds
                          ? `${ex.targetSets} hiệp × ${ex.targetSeconds} giây`
                          : `${ex.targetSets} hiệp`;
                      return (
                        <li
                          key={`${ex.exerciseId}-${idx}`}
                          className="flex items-center justify-between gap-2 py-2 text-sm"
                        >
                          <span className="min-w-0 flex-1 truncate text-stone-800">
                            {info?.name ?? ex.exerciseId}
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-stone-500">
                            {target}
                            {ex.restSeconds ? ` · ${ex.restSeconds}s` : ''}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ))}

            <section className="card p-3.5">
              <button
                type="button"
                role="switch"
                aria-checked={setAsActive}
                onClick={() => setSetAsActive((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
              >
                <span className="text-sm font-medium text-stone-900">
                  Đặt làm giáo trình đang theo
                </span>
                <span
                  className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 ${
                    setAsActive ? 'bg-brand-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                      setAsActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </section>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate('/giao-trinh', { replace: true })}
                className="btn-secondary px-4"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="btn-primary btn-lg flex-1"
              >
                Nhận giáo trình
              </button>
            </div>
          </div>
        )}
      </TapPage>

      {scannerOpen && (
        <QrScannerSheet
          onClose={() => setScannerOpen(false)}
          onReceiveToken={(nextToken) => {
            setScannerOpen(false);
            setSearchParams({ d: nextToken }, { replace: true });
          }}
        />
      )}
    </>
  );
}
