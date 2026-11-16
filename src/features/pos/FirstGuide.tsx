import { useState } from 'react';
import { Icon, type IconName } from '../../ui/Icon';

export const GUIDE_DONE_KEY = 'sbh.guideDone';

const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'cart',
    title: 'Bấm vào món',
    body: 'Bấm món khách gọi, bấm nhiều lần để tăng số lượng.',
  },
  {
    icon: 'cash',
    title: 'Thu tiền',
    body: 'Bấm thanh xanh ở dưới, chọn tiền mặt hoặc chuyển khoản rồi bấm Thanh toán.',
  },
  {
    icon: 'chart',
    title: 'Xem tiền hôm nay',
    body: 'Vào Báo cáo để xem hôm nay bán được bao nhiêu.',
  },
];

export function isGuideDone(): boolean {
  try {
    return localStorage.getItem(GUIDE_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markGuideDone() {
  try {
    localStorage.setItem(GUIDE_DONE_KEY, '1');
  } catch {
    // Bỏ qua khi trình duyệt chặn lưu trữ cục bộ
  }
}

/** Hộp hướng dẫn 3 bước cho lần đầu vào màn hình bán hàng. */
export function FirstGuide({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const finish = () => {
    markGuideDone();
    onDone();
  };

  const next = () => {
    if (isLast) finish();
    else setStep((i) => i + 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="first-guide-title"
        className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl"
      >
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Icon name={current.icon} size={64} />
        </div>
        <h2 id="first-guide-title" className="mt-4 text-xl font-semibold text-stone-900">
          {current.title}
        </h2>
        <p className="mt-2 text-base text-stone-600">{current.body}</p>

        <div className="mt-5 flex items-center justify-center gap-2" aria-label={`Bước ${step + 1} trên ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span
              key={s.title}
              className={`h-2.5 rounded-full transition-all ${i === step ? 'w-6 bg-brand-600' : 'w-2.5 bg-stone-300'}`}
            />
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button type="button" className="btn-primary w-full" onClick={next}>
            {isLast ? 'Bắt đầu bán' : 'Tiếp'}
          </button>
          <button
            type="button"
            className="min-h-11 w-full text-sm font-semibold text-stone-500 hover:text-stone-700"
            onClick={finish}
          >
            Bỏ qua
          </button>
        </div>
      </div>
    </div>
  );
}
