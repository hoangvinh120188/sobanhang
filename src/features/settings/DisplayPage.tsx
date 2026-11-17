import { confirmDialog, toast } from '../../ui/dialogs';
import {
  ACCENT_OPTIONS,
  FONT_OPTIONS,
  SIZE_OPTIONS,
  useDisplay,
  WEIGHT_OPTIONS,
} from '../../ui/display';
import { Icon } from '../../ui/Icon';
import { Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';

export function DisplayPage() {
  const { prefs, setPrefs, reset } = useDisplay();

  const onReset = async () => {
    const ok = await confirmDialog({
      title: 'Trả về mặc định?',
      message: 'Cỡ chữ, độ đậm, kiểu chữ và màu sẽ quay về như ban đầu.',
      okText: 'Trả về mặc định',
    });
    if (!ok) return;
    reset();
    toast('Đã trả về mặc định');
  };

  return (
    <Page title="Chữ và màu" back="/more">
      <div className="flex flex-col gap-3">
        <section className="card p-4" aria-label="Xem trước">
          <p className="text-xs font-medium text-stone-500">Xem trước</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium text-stone-900">Cà phê sữa</p>
              <p className="truncate text-sm text-stone-500">Đá riêng, ít ngọt</p>
            </div>
            <span className="shrink-0 font-medium text-stone-900 tabular-nums">18.000đ</span>
          </div>
          <button type="button" className="btn-primary mt-3 w-full">
            Thanh toán
          </button>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Cỡ chữ</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {SIZE_OPTIONS.map((o) => {
              const active = prefs.size === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrefs({ size: o.value })}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span style={{ fontSize: o.samplePx }} className="leading-tight font-medium">
                    Aa
                  </span>
                  <span className="text-sm font-medium">{o.label}</span>
                  {active && <Icon name="check" size={18} className="absolute top-2 right-2 text-brand-700" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Độ đậm</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {WEIGHT_OPTIONS.map((o) => {
              const active = prefs.weight === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrefs({ weight: o.value })}
                  className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span style={{ fontWeight: o.value === 'dam' ? 600 : 400 }} className="min-w-0 truncate">
                    {o.label}
                  </span>
                  {active && <Icon name="check" size={18} className="shrink-0 text-brand-700" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Kiểu chữ</h2>
          <div className="mt-2 flex flex-col gap-2">
            {FONT_OPTIONS.map((o) => {
              const active = prefs.font === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrefs({ font: o.value })}
                  className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-4 py-2 text-left transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span style={{ fontFamily: o.fontFamily }} className="min-w-0 flex-1 truncate font-medium">
                    {o.label}
                  </span>
                  {active && <Icon name="check" size={18} className="shrink-0 text-brand-700" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Màu chủ đạo</h2>
          <div className="mt-2 flex flex-col gap-2">
            {ACCENT_OPTIONS.map((o) => {
              const active = prefs.accent === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrefs({ accent: o.value })}
                  className={`flex min-h-12 items-center gap-3 rounded-xl border-2 px-4 py-2 text-left transition-colors duration-150 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span
                    className="h-6 w-6 shrink-0 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: o.swatch }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 font-medium">{o.label}</span>
                  {active && <Icon name="check" size={18} className="shrink-0 text-brand-700" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card px-4 py-2">
          <Toggle
            checked={prefs.contrast}
            onChange={(v) => setPrefs({ contrast: v })}
            label="Tương phản cao"
            hint="Nền trắng, chữ phụ và viền đậm hơn để dễ đọc."
          />
        </section>

        <button type="button" className="btn-ghost w-full" onClick={onReset}>
          Trả về mặc định
        </button>
      </div>
    </Page>
  );
}
