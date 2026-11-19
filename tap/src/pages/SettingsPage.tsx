import { useEffect, useState } from 'react';
import { toast } from '../../../src/ui/dialogs';
import { TapPage } from '../components/Shell';
import { saveTapSettings, useTapSettings } from '../hooks/useTapData';
import { playRestChime, unlockAudio } from '../lib/sound';

const PRESETS = [60, 90, 120, 180];

export function SettingsPage() {
  const settings = useTapSettings();
  const [restDraft, setRestDraft] = useState('90');
  const [nameDraft, setNameDraft] = useState('');
  const [heightDraft, setHeightDraft] = useState('');
  const [targetWeightDraft, setTargetWeightDraft] = useState('');

  useEffect(() => {
    if (settings) {
      setRestDraft(String(settings.defaultRestSeconds));
      setNameDraft(settings.userName ?? '');
      setHeightDraft(settings.heightCm ? String(settings.heightCm) : '');
      setTargetWeightDraft(settings.targetWeightKg ? String(settings.targetWeightKg) : '');
    }
  }, [settings?.defaultRestSeconds, settings?.userName, settings?.heightCm, settings?.targetWeightKg]);

  if (!settings) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const hRaw = heightDraft.replace(/,/g, '.').trim();
    let heightCm: number | undefined;
    if (hRaw) {
      const parsed = Number.parseFloat(hRaw);
      if (!Number.isFinite(parsed) || parsed < 80 || parsed > 250) {
        toast('Chiều cao cần nằm trong khoảng 80 đến 250 cm', 'error');
        return;
      }
      heightCm = Math.round(parsed * 10) / 10;
    }

    const wRaw = targetWeightDraft.replace(/,/g, '.').trim();
    let targetWeightKg: number | undefined;
    if (wRaw) {
      const parsed = Number.parseFloat(wRaw);
      if (!Number.isFinite(parsed) || parsed < 20 || parsed > 300) {
        toast('Cân nặng mục tiêu không hợp lệ', 'error');
        return;
      }
      targetWeightKg = Math.round(parsed * 10) / 10;
    }

    await saveTapSettings({
      userName: nameDraft.trim(),
      heightCm,
      targetWeightKg,
    });
    toast('Đã lưu thông tin cá nhân');
  };

  const applyRestSeconds = async (sec: number) => {
    const clamped = Math.min(600, Math.max(10, Math.round(sec)));
    setRestDraft(String(clamped));
    await saveTapSettings({ defaultRestSeconds: clamped });
    toast(`Đã đặt thời gian nghỉ ${clamped} giây`);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(restDraft, 10);
    if (!Number.isFinite(parsed) || parsed < 10) {
      toast('Thời gian nghỉ tối thiểu 10 giây', 'error');
      return;
    }
    await applyRestSeconds(parsed);
  };

  return (
    <TapPage title="Cài đặt" back="/them">
      <div className="space-y-3">
        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Hồ sơ & mục tiêu</h2>
          <p className="mt-1 text-sm text-stone-500">
            Dùng để tính chỉ số BMI và hiển thị trên ảnh tiến độ tháng.
          </p>
          <form onSubmit={handleSaveProfile} className="mt-3 space-y-3">
            <div>
              <label htmlFor="set-name" className="label">
                Tên của bạn
              </label>
              <input
                id="set-name"
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Ví dụ: Minh"
                className="input"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="set-height" className="label">
                  Chiều cao (cm)
                </label>
                <input
                  id="set-height"
                  type="text"
                  inputMode="decimal"
                  value={heightDraft}
                  onChange={(e) => setHeightDraft(e.target.value)}
                  placeholder="170"
                  className="input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="set-target-weight" className="label">
                  Cân nặng mục tiêu (kg)
                </label>
                <input
                  id="set-target-weight"
                  type="text"
                  inputMode="decimal"
                  value={targetWeightDraft}
                  onChange={(e) => setTargetWeightDraft(e.target.value)}
                  placeholder="65"
                  className="input tabular-nums"
                />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">
              Lưu hồ sơ
            </button>
          </form>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Thời gian nghỉ mặc định</h2>
          <p className="mt-1 text-sm text-stone-500">
            Đồng hồ tự chạy sau khi bạn đánh dấu xong một hiệp.
          </p>

          <div className="mt-3 grid grid-cols-4 gap-2">
            {PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => applyRestSeconds(sec)}
                className={`min-h-11 rounded-xl border text-sm font-medium tabular-nums transition-colors duration-150 ${
                  settings.defaultRestSeconds === sec
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : 'border-stone-300 bg-white text-stone-800'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
            <input
              type="number"
              min={10}
              max={600}
              inputMode="numeric"
              value={restDraft}
              onChange={(e) => setRestDraft(e.target.value)}
              aria-label="Số giây nghỉ tùy chỉnh"
              className="input flex-1 tabular-nums"
            />
            <button type="submit" className="btn-primary shrink-0 px-4">
              Lưu
            </button>
          </form>
        </section>

        <section className="card divide-y divide-stone-100">
          <button
            type="button"
            onClick={() => saveTapSettings({ vibrate: !settings.vibrate })}
            className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div>
              <div className="font-medium text-stone-900">Rung khi hết giờ</div>
              <div className="text-xs text-stone-500">
                Thiết bị rung nhẹ khi đếm ngược về 0
              </div>
            </div>
            <span
              className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 ${
                settings.vibrate ? 'bg-brand-600' : 'bg-stone-300'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                  settings.vibrate ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => saveTapSettings({ sound: !settings.sound })}
            className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div>
              <div className="font-medium text-stone-900">Âm báo khi hết giờ</div>
              <div className="text-xs text-stone-500">
                Phát tiếng chuông ngắn báo sẵn sàng vào hiệp tiếp
              </div>
            </div>
            <span
              className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 ${
                settings.sound ? 'bg-brand-600' : 'bg-stone-300'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                  settings.sound ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <div className="p-4">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                playRestChime();
                if (settings.vibrate && 'vibrate' in navigator) {
                  try {
                    navigator.vibrate([200, 100, 200]);
                  } catch {
                    // Bỏ qua
                  }
                }
              }}
              className="btn-secondary w-full"
            >
              Thử chuông & rung
            </button>
          </div>
        </section>
      </div>
    </TapPage>
  );
}
