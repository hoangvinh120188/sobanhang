import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BUSINESS_LABELS, db, defaultSettings, MODULE_PRESETS, type BusinessType } from '../../db/schema';
import { seedSampleData } from '../../db/seed';
import { parseBackup, restoreBackup } from '../../backup/backup';
import { CloudRestore } from '../../cloud/CloudRestore';
import { toastError } from '../../ui/dialogs';
import { SIZE_OPTIONS, useDisplay } from '../../ui/display';
import { Icon } from '../../ui/Icon';
import { Field, Toggle } from '../../ui/inputs';

const HINTS: Record<BusinessType, string> = {
  cart: 'Bán mang đi, bấm món là tính tiền. Có size, topping.',
  cafe: 'Có bàn, khách gọi thêm món rồi mới tính tiền.',
  retail: 'Theo dõi tồn kho, nhập hàng, quét mã vạch, khách ghi nợ.',
};

export function Onboarding() {
  const [shopName, setShopName] = useState('');
  const [type, setType] = useState<BusinessType>('cart');
  const [sample, setSample] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cloud, setCloud] = useState(false);
  const size = useDisplay((s) => s.prefs.size);
  const setPrefs = useDisplay((s) => s.setPrefs);

  const start = async () => {
    setBusy(true);
    try {
      if (sample) await seedSampleData(type);
      await db.settings.put({
        ...defaultSettings(),
        onboarded: true,
        shopName: shopName.trim() || 'Tiệm của tôi',
        businessType: type,
        modules: { ...MODULE_PRESETS[type] },
      });
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  const restore = async (file: File | undefined) => {
    if (!file) return;
    try {
      await restoreBackup(parseBackup(await file.text()));
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-5 p-6">
        <div className="pt-6">
          <img src="favicon.svg" alt="" className="h-16 w-16" />
          <h1 className="mt-4 text-3xl font-semibold">Sổ Bán Hàng</h1>
          <p className="mt-1 text-stone-600">Bán hàng không cần mạng. Dữ liệu nằm ngay trên máy của bạn.</p>
        </div>

        <Field label="Tên tiệm">
          <input
            className="input"
            placeholder="Ví dụ: Bánh mì Cô Ba"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
          />
        </Field>

        <div>
          <span className="label">Cỡ chữ</span>
          <div className="grid grid-cols-2 gap-2">
            {SIZE_OPTIONS.map((o) => {
              const active = size === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrefs({ size: o.value })}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2 py-2 ${active ? 'border-brand-600 bg-brand-50' : 'border-stone-200'}`}
                >
                  <span style={{ fontSize: o.samplePx }} className="leading-tight font-semibold">
                    Aa
                  </span>
                  <span className="text-sm font-medium">{o.label}</span>
                  {active && <Icon name="check" size={18} className="absolute top-2 right-2 text-brand-700" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="label">Tiệm của bạn bán gì?</span>
          <div className="flex flex-col gap-2">
            {(Object.keys(BUSINESS_LABELS) as BusinessType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={`rounded-2xl border-2 p-4 text-left ${type === t ? 'border-brand-600 bg-brand-50' : 'border-stone-200'}`}
              >
                <span className="block font-semibold">{BUSINESS_LABELS[t]}</span>
                <span className="block text-sm text-stone-600">{HINTS[t]}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-stone-500">Sau này đổi được trong phần Cài đặt.</p>
        </div>

        <Toggle
          checked={sample}
          onChange={setSample}
          label="Thêm vài món mẫu"
          hint="Để dùng thử ngay, xóa hoặc sửa lại sau."
        />

        <div className="mt-auto flex flex-col gap-3 pb-4">
          <button className="btn-primary min-h-14 text-lg" disabled={busy} onClick={start}>
            Bắt đầu bán hàng
          </button>
          <label className="btn-soft cursor-pointer">
            Tôi có file sao lưu cũ
            <input type="file" accept=".json,application/json" hidden onChange={(e) => restore(e.target.files?.[0])} />
          </label>
          <button className="btn-soft" onClick={() => setCloud(true)}>
            Lấy lại dữ liệu từ đám mây
          </button>
          <Link to="/gioi-thieu" className="flex min-h-11 items-center justify-center text-sm text-stone-500 underline">
            Xem giới thiệu
          </Link>
        </div>
      </div>
      {cloud && <CloudRestore onClose={() => setCloud(false)} />}
    </div>
  );
}
