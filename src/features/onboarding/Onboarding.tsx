import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BUSINESS_LABELS, db, defaultSettings, MODULE_PRESETS, type BusinessType } from '../../db/schema';
import { DEFAULT_GYM_LEVELS, seedSampleData } from '../../db/seed';
import { parseBackup, restoreBackup } from '../../backup/backup';
import { CloudRestore } from '../../cloud/CloudRestore';
import { toastError } from '../../ui/dialogs';
import { SIZE_OPTIONS, useDisplay } from '../../ui/display';
import { Icon } from '../../ui/Icon';
import { Field, Toggle } from '../../ui/inputs';

const HINTS: Record<BusinessType, string> = {
  cart: 'Bán mang đi, bấm món là tính tiền. Có size, topping.',
  cafe: 'Khách trả tiền trước, nhận số trên bill, có màn Đang làm. Có size, topping.',
  retail: 'Theo dõi tồn kho, nhập hàng, quét mã vạch, khách ghi nợ.',
  gym: 'Hội viên, gói tháng, gói buổi, bán thêm nước, whey.',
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
        ...(type === 'gym' && sample ? { memberLevels: [...DEFAULT_GYM_LEVELS] } : {}),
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
    <div className="flex h-full flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-6">
          <div className="pt-2">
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
            <div className="grid grid-cols-2 gap-3">
              {SIZE_OPTIONS.map((o) => {
                const active = size === o.value;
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
          </div>

          <div>
            <span className="label">Tiệm của bạn bán gì?</span>
            <div className="flex flex-col gap-3">
              {(Object.keys(BUSINESS_LABELS) as BusinessType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  aria-pressed={type === t}
                  className={`rounded-2xl border-2 p-4 text-left transition-colors duration-150 ${type === t ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                >
                  <span className="block font-medium text-stone-900">{BUSINESS_LABELS[t]}</span>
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

          <div className="flex flex-col gap-3">
            <label className="btn-secondary cursor-pointer">
              Tôi có file sao lưu cũ
              <input type="file" accept=".json,application/json" hidden onChange={(e) => restore(e.target.files?.[0])} />
            </label>
            <button className="btn-secondary" onClick={() => setCloud(true)}>
              Lấy lại dữ liệu từ đám mây
            </button>
            <Link to="/gioi-thieu" className="btn-ghost">
              Xem giới thiệu
            </Link>
          </div>
        </div>
      </div>

      <div className="bottom-bar">
        <div className="mx-auto max-w-md">
          <button className="btn-primary btn-lg w-full" disabled={busy} onClick={start}>
            Bắt đầu bán hàng
          </button>
        </div>
      </div>
      {cloud && <CloudRestore onClose={() => setCloud(false)} />}
    </div>
  );
}
