import { useMemo, useState } from 'react';
import { toast } from '../../../src/ui/dialogs';
import {
  PROGRAM_TEMPLATES,
  recommendTemplateForGoal,
  type FitnessGoal,
} from '../data/programTemplates';
import { completeOnboarding, usePrograms } from '../hooks/useTapData';
import { isIOS, promptTapInstall, useInstall, useIsTapInstalled } from '../lib/install';
import { TapIcon } from './TapIcon';

const GOALS: { id: FitnessGoal; label: string; desc: string }[] = [
  { id: 'lose', label: 'Giảm cân', desc: 'Đốt mỡ đều đặn, giữ sức bền và săn chắc' },
  { id: 'gain', label: 'Tăng cơ', desc: 'Tăng mức tạ và phát triển các nhóm cơ chính' },
  { id: 'fit', label: 'Khỏe mạnh', desc: 'Duy trì thói quen vận động, dẻo dai hơn' },
];

function parseDecimal(raw: string): number | undefined {
  const clean = raw.replace(/,/g, '.').trim();
  if (!clean) return undefined;
  const val = Number.parseFloat(clean);
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

export function OnboardingFlow() {
  const programs = usePrograms();
  const installEvent = useInstall((s) => s.event);
  const installed = useIsTapInstalled();

  const [step, setStep] = useState<1 | 2>(1);
  const [userName, setUserName] = useState('');
  const [heightText, setHeightText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [goal, setGoal] = useState<FitnessGoal>('fit');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    () => recommendTemplateForGoal('fit').id,
  );
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const recommended = useMemo(() => recommendTemplateForGoal(goal), [goal]);

  const templateChoices = useMemo(() => {
    if (!programs || programs.length === 0) {
      return PROGRAM_TEMPLATES.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        dayCount: t.days.length,
        dayNames: t.days.map((d) => d.name).join(' · '),
      }));
    }
    return programs.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description ?? '',
      dayCount: p.days.length,
      dayNames: p.days.map((d) => d.name).join(' · '),
    }));
  }, [programs]);

  const handleSkip = async () => {
    setBusy(true);
    try {
      await completeOnboarding({});
    } finally {
      setBusy(false);
    }
  };

  const goStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedProgramId(recommendTemplateForGoal(goal).id);
    setStep(2);
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await completeOnboarding({
        userName,
        heightCm: parseDecimal(heightText),
        weightKg: parseDecimal(weightText),
        goal,
        activeProgramId: selectedProgramId || undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleInstall = async () => {
    if (installEvent) {
      await promptTapInstall();
      return;
    }
    if (isIOS()) {
      setIosGuideOpen((v) => !v);
      return;
    }
    toast('Mở menu trình duyệt và chọn Thêm vào màn hình chính');
  };

  return (
    <div className="flex h-full flex-col bg-stone-100">
      <header className="shrink-0 border-b border-stone-200 bg-white">
        <div className="mx-auto flex min-h-14 max-w-lg items-center justify-between px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white">
              T
            </span>
            <span className="text-base font-semibold text-stone-900">Sổ Tập</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
              Bước {step}/2
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleSkip}
            className="btn-ghost min-h-11 px-3 text-sm text-stone-600"
          >
            Bỏ qua
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg p-4">
          {step === 1 ? (
            <form onSubmit={goStep2} className="space-y-4">
              <div className="card p-4 space-y-4">
                <div>
                  <h1 className="text-xl font-semibold text-stone-900">
                    Chào mừng tới Sổ Tập
                  </h1>
                  <p className="mt-1 text-sm text-stone-600">
                    Dữ liệu tập luyện lưu ngay trên máy, miễn phí và không cần đăng nhập.
                  </p>
                </div>

                <div>
                  <label htmlFor="ob-name" className="label">
                    Tên của bạn (tùy chọn)
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Ví dụ: Minh"
                    className="input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ob-height" className="label">
                      Chiều cao (cm)
                    </label>
                    <input
                      id="ob-height"
                      type="text"
                      inputMode="decimal"
                      value={heightText}
                      onChange={(e) => setHeightText(e.target.value)}
                      placeholder="170"
                      className="input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="ob-weight" className="label">
                      Cân nặng (kg)
                    </label>
                    <input
                      id="ob-weight"
                      type="text"
                      inputMode="decimal"
                      value={weightText}
                      onChange={(e) => setWeightText(e.target.value)}
                      placeholder="65"
                      className="input tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <span className="label">Mục tiêu của bạn</span>
                  <div className="space-y-2">
                    {GOALS.map((g) => {
                      const active = goal === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGoal(g.id)}
                          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors duration-150 ${
                            active
                              ? 'border-brand-600 bg-brand-50'
                              : 'border-stone-200 bg-white hover:bg-stone-50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold ${
                                active ? 'text-brand-800' : 'text-stone-900'
                              }`}
                            >
                              {g.label}
                            </div>
                            <div className="text-xs text-stone-600">{g.desc}</div>
                          </div>
                          {active && (
                            <TapIcon name="check" size={20} className="shrink-0 text-brand-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button type="submit" className="btn-primary btn-lg w-full">
                Tiếp tục
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="card p-4 space-y-3">
                <div>
                  <h1 className="text-xl font-semibold text-stone-900">
                    Giáo trình gợi ý cho bạn
                  </h1>
                  <p className="mt-1 text-sm text-stone-600">
                    Chọn một giáo trình để Sổ Tập chuẩn bị sẵn bài và gợi ý tăng tạ mỗi buổi. Bạn có thể đổi hoặc tự tạo sau.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {templateChoices.map((tpl) => {
                    const active = selectedProgramId === tpl.id;
                    const isRecommended = tpl.id === recommended.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedProgramId(tpl.id)}
                        className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors duration-150 ${
                          active
                            ? 'border-brand-600 bg-brand-50'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-semibold ${
                                active ? 'text-brand-800' : 'text-stone-900'
                              }`}
                            >
                              {tpl.name}
                            </span>
                            {isRecommended && (
                              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                                Phù hợp nhất
                              </span>
                            )}
                          </div>
                          {tpl.description && (
                            <p className="mt-1 text-xs leading-relaxed text-stone-600">
                              {tpl.description}
                            </p>
                          )}
                          <p className="mt-1 text-xs font-medium text-stone-500">
                            {tpl.dayCount} buổi: {tpl.dayNames}
                          </p>
                        </div>
                        {active && (
                          <TapIcon name="check" size={20} className="mt-0.5 shrink-0 text-brand-600" />
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setSelectedProgramId('')}
                    className={`flex min-h-12 w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium ${
                      selectedProgramId === ''
                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <span>Tôi sẽ tự chọn bài khi tập</span>
                    {selectedProgramId === '' && (
                      <TapIcon name="check" size={18} className="text-brand-600" />
                    )}
                  </button>
                </div>
              </div>

              {!installed && (
                <section className="card p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-stone-900">
                        Cài lên màn hình chính
                      </div>
                      <p className="mt-0.5 text-xs text-stone-600">
                        Mở nhanh như app riêng và dùng khi không có mạng.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleInstall}
                      className="btn-secondary min-h-11 shrink-0 px-3 text-sm"
                    >
                      <TapIcon name="phone" size={18} />
                      Cài app
                    </button>
                  </div>
                  {iosGuideOpen && (
                    <p className="mt-2.5 rounded-xl bg-stone-50 p-2.5 text-xs leading-relaxed text-stone-700">
                      Trên Safari iPhone: bấm nút Chia sẻ ở thanh dưới, chọn Thêm vào MH chính rồi bấm Thêm.
                    </p>
                  )}
                </section>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep(1)}
                  className="btn-secondary px-4"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFinish}
                  className="btn-primary btn-lg flex-1"
                >
                  Bắt đầu tập
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
