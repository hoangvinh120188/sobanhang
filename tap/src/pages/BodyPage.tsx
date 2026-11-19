import { useEffect, useMemo, useRef, useState } from 'react';
import { dayKey } from '../../../src/domain/util';
import { confirmDialog, toast, toastError } from '../../../src/ui/dialogs';
import { BodyTrendChart } from '../components/BodyTrendChart';
import { NumericCell } from '../components/NumericCell';
import { TapPage } from '../components/Shell';
import { TapIcon } from '../components/TapIcon';
import type { BodyMetric } from '../db';
import {
  formatDayKeyVi,
  formatDecimalVi,
  getBmiInfo,
  getLatestWeightKg,
  getMonthWeightProgress,
} from '../domain/body';
import {
  saveTapSettings,
  softDeleteBodyMetric,
  upsertBodyMetric,
  useBodyMetrics,
  useTapSettings,
} from '../hooks/useTapData';
import { compressBodyPhoto } from '../lib/image';

const BMI_BADGE_STYLE = {
  underweight: 'bg-sky-50 text-sky-800 border-sky-200',
  normal: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  overweight: 'bg-amber-50 text-amber-800 border-amber-200',
  obese: 'bg-red-50 text-red-800 border-red-200',
} as const;

export function BodyPage() {
  const settings = useTapSettings();
  const metrics = useBodyMetrics();

  const today = dayKey(Date.now());
  const [selectedDay, setSelectedDay] = useState(today);
  const [weightKg, setWeightKg] = useState<number | undefined>(undefined);
  const [bodyFatPct, setBodyFatPct] = useState<number | undefined>(undefined);
  const [waistCm, setWaistCm] = useState<number | undefined>(undefined);
  const [chestCm, setChestCm] = useState<number | undefined>(undefined);
  const [hipCm, setHipCm] = useState<number | undefined>(undefined);
  const [armCm, setArmCm] = useState<number | undefined>(undefined);
  const [thighCm, setThighCm] = useState<number | undefined>(undefined);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [showMoreMeasures, setShowMoreMeasures] = useState(false);
  const [saving, setSaving] = useState(false);

  const [heightDraft, setHeightDraft] = useState('');
  const [editingHeight, setEditingHeight] = useState(false);

  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLElement>(null);

  const metricByDay = useMemo(() => {
    const map = new Map<string, BodyMetric>();
    for (const m of metrics ?? []) {
      if (!map.has(m.dayKey)) map.set(m.dayKey, m);
    }
    return map;
  }, [metrics]);

  const existingForDay = metricByDay.get(selectedDay);

  useEffect(() => {
    if (existingForDay) {
      setWeightKg(existingForDay.weightKg);
      setBodyFatPct(existingForDay.bodyFatPct);
      setWaistCm(existingForDay.waistCm);
      setChestCm(existingForDay.chestCm);
      setHipCm(existingForDay.hipCm);
      setArmCm(existingForDay.armCm);
      setThighCm(existingForDay.thighCm);
      setPhoto(existingForDay.photo);
      setNote(existingForDay.note ?? '');
      if (
        existingForDay.chestCm ||
        existingForDay.hipCm ||
        existingForDay.armCm ||
        existingForDay.thighCm
      ) {
        setShowMoreMeasures(true);
      }
    } else {
      setWeightKg(undefined);
      setBodyFatPct(undefined);
      setWaistCm(undefined);
      setChestCm(undefined);
      setHipCm(undefined);
      setArmCm(undefined);
      setThighCm(undefined);
      setPhoto(undefined);
      setNote('');
    }
  }, [selectedDay, existingForDay?.id, existingForDay?.updatedAt]);

  useEffect(() => {
    if (settings?.heightCm) {
      setHeightDraft(String(settings.heightCm));
    }
  }, [settings?.heightCm]);

  const photoMetricsAsc = useMemo(() => {
    if (!metrics) return [];
    return metrics
      .filter((m) => !!m.photo)
      .slice()
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey) || a.at - b.at);
  }, [metrics]);

  useEffect(() => {
    if (photoMetricsAsc.length >= 2) {
      const validBefore = photoMetricsAsc.some((m) => m.id === beforeId);
      const validAfter = photoMetricsAsc.some((m) => m.id === afterId);
      if (!validBefore || !validAfter || beforeId === afterId) {
        if (!validBefore || beforeId === afterId) {
          setBeforeId(photoMetricsAsc[0].id);
        }
        if (!validAfter || beforeId === afterId) {
          setAfterId(photoMetricsAsc[photoMetricsAsc.length - 1].id);
        }
      }
    } else if (photoMetricsAsc.length === 1) {
      setBeforeId(photoMetricsAsc[0].id);
      setAfterId(photoMetricsAsc[0].id);
    } else {
      setBeforeId('');
      setAfterId('');
    }
  }, [photoMetricsAsc, beforeId, afterId]);

  if (!settings || !metrics) return null;

  const latestWeight = getLatestWeightKg(metrics);
  const bmiInfo = getBmiInfo(settings.heightCm, latestWeight ?? undefined);
  const monthProgress = getMonthWeightProgress(metrics, today.slice(0, 7));

  const handleSaveHeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(heightDraft.replace(/,/g, '.'));
    if (!Number.isFinite(parsed) || parsed < 80 || parsed > 250) {
      toast('Nhập chiều cao hợp lệ (từ 80 đến 250 cm)', 'error');
      return;
    }
    await saveTapSettings({ heightCm: Math.round(parsed * 10) / 10 });
    setEditingHeight(false);
    toast('Đã lưu chiều cao');
  };

  const handlePickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressBodyPhoto(file, 1080, 0.82);
      setPhoto(compressed);
      toast('Đã thêm ảnh');
    } catch (e) {
      toastError(e);
    }
  };

  const handleSaveMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasAnyValue =
      (weightKg !== undefined && weightKg > 0) ||
      (bodyFatPct !== undefined && bodyFatPct > 0) ||
      (waistCm !== undefined && waistCm > 0) ||
      (chestCm !== undefined && chestCm > 0) ||
      (hipCm !== undefined && hipCm > 0) ||
      (armCm !== undefined && armCm > 0) ||
      (thighCm !== undefined && thighCm > 0) ||
      !!photo ||
      !!note.trim();

    if (!hasAnyValue) {
      toast('Nhập ít nhất một chỉ số hoặc chọn ảnh trước khi lưu', 'error');
      return;
    }

    setSaving(true);
    try {
      await upsertBodyMetric({
        dayKey: selectedDay,
        weightKg,
        bodyFatPct,
        chestCm,
        waistCm,
        hipCm,
        armCm,
        thighCm,
        photo,
        note,
      });
      toast(
        existingForDay
          ? `Đã cập nhật chỉ số ngày ${formatDayKeyVi(selectedDay)}`
          : `Đã lưu chỉ số ngày ${formatDayKeyVi(selectedDay)}`,
      );
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMetric = async (m: BodyMetric) => {
    const ok = await confirmDialog({
      title: `Xóa chỉ số ngày ${formatDayKeyVi(m.dayKey)}?`,
      message: 'Bản ghi và ảnh của ngày này sẽ bị xóa khỏi biểu đồ.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    await softDeleteBodyMetric(m.id);
    toast('Đã xóa bản ghi');
  };

  const beforeMetric = photoMetricsAsc.find((m) => m.id === beforeId);
  const afterMetric = photoMetricsAsc.find((m) => m.id === afterId);

  return (
    <TapPage title="Cơ thể">
      <div className="space-y-4">
        {/* Tóm tắt BMI & cân nặng tháng */}
        <section className="card p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900">Chỉ số BMI & cân nặng</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Chuẩn châu Á: &lt; 18,5 gầy · 18,5–22,9 bình thường · 23–24,9 thừa cân · ≥ 25 béo phì
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingHeight((v) => !v)}
              className="btn-ghost min-h-11 shrink-0 px-2.5 text-xs font-medium text-brand-700"
            >
              {settings.heightCm ? `${formatDecimalVi(settings.heightCm)} cm` : 'Nhập chiều cao'}
            </button>
          </div>

          {editingHeight && (
            <form onSubmit={handleSaveHeight} className="flex gap-2 rounded-xl bg-stone-50 p-2.5">
              <input
                type="text"
                inputMode="decimal"
                value={heightDraft}
                onChange={(e) => setHeightDraft(e.target.value)}
                placeholder="Chiều cao (cm), ví dụ 170"
                aria-label="Chiều cao (cm)"
                className="input min-h-11 flex-1"
              />
              <button type="submit" className="btn-primary min-h-11 shrink-0 px-4 text-sm">
                Lưu
              </button>
            </form>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-stone-50 p-3">
              <div className="text-xs text-stone-500">BMI hiện tại</div>
              {bmiInfo ? (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-xl font-semibold tabular-nums text-stone-900">
                    {formatDecimalVi(bmiInfo.bmi)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${BMI_BADGE_STYLE[bmiInfo.category]}`}
                  >
                    {bmiInfo.label}
                  </span>
                </div>
              ) : (
                <div className="mt-1 text-xs text-stone-500">
                  {!settings.heightCm ? 'Chưa có chiều cao' : 'Chưa có cân nặng'}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-stone-50 p-3">
              <div className="text-xs text-stone-500">Cân nặng tháng này</div>
              {monthProgress ? (
                <div className="mt-1">
                  <div className="text-sm font-semibold tabular-nums text-stone-900">
                    {monthProgress.count === 1 ||
                    monthProgress.startDayKey === monthProgress.currentDayKey
                      ? `${formatDecimalVi(monthProgress.currentWeightKg)} kg`
                      : `${formatDecimalVi(monthProgress.startWeightKg)} → ${formatDecimalVi(monthProgress.currentWeightKg)} kg`}
                  </div>
                  {monthProgress.count > 1 && monthProgress.deltaKg !== 0 && (
                    <div className="text-xs font-medium tabular-nums text-brand-700">
                      {monthProgress.deltaKg > 0 ? '+' : ''}
                      {formatDecimalVi(monthProgress.deltaKg)} kg
                    </div>
                  )}
                </div>
              ) : latestWeight !== null ? (
                <div className="mt-1 text-sm font-semibold tabular-nums text-stone-900">
                  Gần nhất: {formatDecimalVi(latestWeight)} kg
                </div>
              ) : (
                <div className="mt-1 text-xs text-stone-500">Chưa có dữ liệu</div>
              )}
            </div>
          </div>
        </section>

        {/* Form nhập chỉ số */}
        <section ref={formRef} className="card p-3.5">
          <form onSubmit={handleSaveMetric} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  {selectedDay === today ? 'Chỉ số hôm nay' : `Chỉ số ngày ${formatDayKeyVi(selectedDay)}`}
                </h2>
                {existingForDay && (
                  <p className="text-xs font-medium text-brand-700">
                    Đã có bản ghi ngày này · Lưu để cập nhật
                  </p>
                )}
              </div>
              <input
                type="date"
                value={selectedDay}
                max={today}
                onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
                aria-label="Chọn ngày ghi chỉ số"
                className="input min-h-11 w-auto px-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Cân nặng (kg)</div>
                <NumericCell
                  value={weightKg}
                  allowDecimal
                  placeholder="65,5"
                  onChange={setWeightKg}
                  ariaLabel="Cân nặng (kg)"
                />
              </div>
              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Mỡ (%)</div>
                <NumericCell
                  value={bodyFatPct}
                  allowDecimal
                  placeholder="18,0"
                  onChange={setBodyFatPct}
                  ariaLabel="Tỷ lệ mỡ (%)"
                />
              </div>
              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Vòng eo (cm)</div>
                <NumericCell
                  value={waistCm}
                  allowDecimal
                  placeholder="78"
                  onChange={setWaistCm}
                  ariaLabel="Vòng eo (cm)"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowMoreMeasures((v) => !v)}
                className="btn-ghost min-h-11 w-full justify-between px-2 text-sm text-stone-700"
              >
                <span>Số đo khác (ngực, mông, tay, đùi)</span>
                <TapIcon
                  name={showMoreMeasures ? 'arrowUp' : 'arrowDown'}
                  size={16}
                  className="text-stone-500"
                />
              </button>

              {showMoreMeasures && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <div className="mb-1 text-xs text-stone-600">Ngực (cm)</div>
                    <NumericCell
                      value={chestCm}
                      allowDecimal
                      placeholder="95"
                      onChange={setChestCm}
                      ariaLabel="Vòng ngực (cm)"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-xs text-stone-600">Mông (cm)</div>
                    <NumericCell
                      value={hipCm}
                      allowDecimal
                      placeholder="96"
                      onChange={setHipCm}
                      ariaLabel="Vòng mông (cm)"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-xs text-stone-600">Tay (cm)</div>
                    <NumericCell
                      value={armCm}
                      allowDecimal
                      placeholder="34"
                      onChange={setArmCm}
                      ariaLabel="Vòng tay (cm)"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-xs text-stone-600">Đùi (cm)</div>
                    <NumericCell
                      value={thighCm}
                      allowDecimal
                      placeholder="55"
                      onChange={setThighCm}
                      ariaLabel="Vòng đùi (cm)"
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="body-note" className="label">
                Ghi chú
              </label>
              <input
                id="body-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Cân buổi sáng, sau tập..."
                className="input min-h-11"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-stone-600">Ảnh theo dõi (lưu trên máy)</span>
                {photo && (
                  <button
                    type="button"
                    onClick={() => setPhoto(undefined)}
                    className="btn-ghost min-h-11 px-2 text-xs text-red-600"
                  >
                    Xóa ảnh
                  </button>
                )}
              </div>

              {photo && (
                <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
                  <img
                    src={photo}
                    alt={`Ảnh ngày ${formatDayKeyVi(selectedDay)}`}
                    className="mx-auto max-h-64 w-auto object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="btn-secondary min-h-11 text-sm"
                >
                  <TapIcon name="camera" size={18} />
                  Chụp ảnh
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="btn-secondary min-h-11 text-sm"
                >
                  <TapIcon name="image" size={18} />
                  Chọn ảnh
                </button>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => {
                  handlePickPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  handlePickPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <button type="submit" disabled={saving} className="btn-primary w-full">
              {existingForDay ? 'Cập nhật chỉ số' : 'Lưu chỉ số'}
            </button>
          </form>
        </section>

        {/* Biểu đồ xu hướng */}
        <BodyTrendChart metrics={metrics} />

        {/* So sánh ảnh trước / sau */}
        <section className="card p-3.5 space-y-3">
          <h2 className="text-base font-semibold text-stone-900">So sánh ảnh trước / sau</h2>
          {photoMetricsAsc.length === 0 ? (
            <p className="text-sm text-stone-500">
              Chụp hoặc chọn ảnh cơ thể ở các ngày khác nhau để so sánh sự thay đổi.
            </p>
          ) : photoMetricsAsc.length === 1 ? (
            <div className="space-y-2">
              <p className="text-sm text-stone-500">
                Hiện có 1 ảnh ngày {formatDayKeyVi(photoMetricsAsc[0].dayKey)}. Thêm ảnh ở một ngày khác để so sánh cạnh nhau.
              </p>
              <img
                src={photoMetricsAsc[0].photo}
                alt={`Ảnh ngày ${formatDayKeyVi(photoMetricsAsc[0].dayKey)}`}
                className="aspect-[3/4] w-40 rounded-xl border border-stone-200 object-cover"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="compare-before" className="label text-xs">
                    Ngày trước
                  </label>
                  <select
                    id="compare-before"
                    value={beforeId}
                    onChange={(e) => setBeforeId(e.target.value)}
                    className="input min-h-11 px-2 text-sm"
                  >
                    {photoMetricsAsc.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatDayKeyVi(m.dayKey)}
                        {m.weightKg ? ` (${formatDecimalVi(m.weightKg)}kg)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="compare-after" className="label text-xs">
                    Ngày sau
                  </label>
                  <select
                    id="compare-after"
                    value={afterId}
                    onChange={(e) => setAfterId(e.target.value)}
                    className="input min-h-11 px-2 text-sm"
                  >
                    {photoMetricsAsc.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatDayKeyVi(m.dayKey)}
                        {m.weightKg ? ` (${formatDecimalVi(m.weightKg)}kg)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[beforeMetric, afterMetric].map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    {item?.photo && (
                      <img
                        src={item.photo}
                        alt={`Ảnh ${idx === 0 ? 'trước' : 'sau'} ngày ${formatDayKeyVi(item.dayKey)}`}
                        className="aspect-[3/4] w-full rounded-xl border border-stone-200 bg-stone-50 object-cover"
                      />
                    )}
                    {item && (
                      <div className="text-center text-xs text-stone-600 tabular-nums">
                        <span className="font-medium text-stone-900">
                          {formatDayKeyVi(item.dayKey)}
                        </span>
                        {item.weightKg ? ` · ${formatDecimalVi(item.weightKg)} kg` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Lịch sử bản ghi */}
        {metrics.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-stone-900">Lịch sử đã ghi</h2>
            <div className="card divide-y divide-stone-100">
              {metrics.map((m) => {
                const parts: string[] = [];
                if (m.weightKg) parts.push(`${formatDecimalVi(m.weightKg)} kg`);
                if (m.bodyFatPct) parts.push(`${formatDecimalVi(m.bodyFatPct)}% mỡ`);
                if (m.waistCm) parts.push(`eo ${formatDecimalVi(m.waistCm)} cm`);
                if (m.photo) parts.push('có ảnh');
                return (
                  <div key={m.id} className="flex min-h-14 items-center gap-2 px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDay(m.dayKey);
                        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="font-medium text-stone-900">
                        {formatDayKeyVi(m.dayKey)}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-stone-500">
                        {parts.join(' · ') || m.note || 'Đã lưu'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMetric(m)}
                      aria-label={`Xóa ngày ${formatDayKeyVi(m.dayKey)}`}
                      className="btn-icon text-stone-400 hover:text-red-600"
                    >
                      <TapIcon name="trash" size={18} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </TapPage>
  );
}
