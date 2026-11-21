import { useState } from 'react';
import { useCategories, useModifierGroups, useSettings } from '../../db/hooks';
import { db, type Product, type ProductPlan } from '../../db/schema';
import { fmt } from '../../domain/money';
import { adjustStock } from '../../domain/stock';
import { stamp } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Field, MoneyInput, readImage, Toggle } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { BarcodeScanner, scannerSupported } from '../pos/BarcodeScanner';

export function ProductForm({
  product,
  defaultIsPlan = false,
  onClose,
}: {
  product?: Product;
  defaultIsPlan?: boolean;
  onClose: () => void;
}) {
  const settings = useSettings();
  const categories = useCategories() ?? [];
  const groups = useModifierGroups() ?? [];
  const defaultUnit = settings.businessType === 'retail' ? 'cái' : settings.businessType === 'gym' ? 'chai' : 'ly';
  const showPlanOption = settings.businessType === 'gym' || !!product?.plan || defaultIsPlan;
  const memberLevels = settings.memberLevels ?? [];
  const planCatId =
    !product && defaultIsPlan
      ? (categories.find((c) => c.name.toLowerCase().includes('gói'))?.id ?? '')
      : '';
  const initialIsPlan = !!product?.plan || defaultIsPlan;
  const [f, setF] = useState({
    name: product?.name ?? '',
    price: product?.price ?? 0,
    cost: product?.cost ?? 0,
    categoryId: product?.categoryId ?? planCatId,
    unit: product?.unit ?? (initialIsPlan ? 'gói' : defaultUnit),
    barcode: product?.barcode ?? '',
    trackStock: initialIsPlan ? false : (product?.trackStock ?? settings.modules.stock),
    stock: 0,
    lowStock: product?.lowStock ?? 0,
    image: product?.image ?? '',
    modifierGroupIds: product?.modifierGroupIds ?? [],
    isPlan: initialIsPlan,
    planUnit: (product?.plan?.days ? 'days' : 'months') as 'months' | 'days',
    planDays: String(product?.plan?.days ?? 1),
    planMonths: String(product?.plan?.months || 1),
    planSessions: product?.plan?.sessions !== undefined ? String(product.plan.sessions) : '',
    planPt: !!product?.plan?.pt,
    levelPrices: { ...(product?.plan?.levelPrices ?? {}) } as Record<string, number>,
  });
  const [scanning, setScanning] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const togglePlan = (next: boolean) => {
    setF((s) => ({
      ...s,
      isPlan: next,
      trackStock: next ? false : settings.modules.stock,
      unit: next && !product && (s.unit === 'chai' || s.unit === 'ly' || s.unit === 'cái')
        ? 'gói'
        : !next && !product && s.unit === 'gói'
          ? defaultUnit
          : s.unit,
    }));
  };

  const save = async () => {
    if (!f.name.trim()) return toast('Chưa nhập tên', 'error');
    let plan: ProductPlan | undefined;
    if (f.isPlan) {
      const byDays = f.planUnit === 'days';
      const months = byDays ? 0 : parseInt(f.planMonths.trim(), 10);
      if (!byDays && (!Number.isFinite(months) || months < 1)) {
        return toast('Số tháng phải từ 1 trở lên', 'error');
      }
      const days = byDays ? parseInt(f.planDays.trim(), 10) : undefined;
      if (byDays && (!Number.isFinite(days) || days! < 1)) {
        return toast('Số ngày phải từ 1 trở lên', 'error');
      }
      let sessions: number | undefined;
      if (!byDays && f.planSessions.trim() !== '') {
        sessions = parseInt(f.planSessions.trim(), 10);
        if (!Number.isFinite(sessions) || sessions < 1) {
          return toast('Số buổi phải từ 1 trở lên hoặc để trống', 'error');
        }
      }
      if (!byDays && f.planPt && (sessions === undefined || sessions < 1)) {
        return toast('Gói PT cần nhập số buổi', 'error');
      }
      const cleanLevelPrices: Record<string, number> = {};
      for (const lvl of memberLevels) {
        const val = f.levelPrices[lvl];
        if (typeof val === 'number' && val > 0) cleanLevelPrices[lvl] = val;
      }
      plan = {
        months,
        ...(days !== undefined ? { days } : {}),
        ...(sessions !== undefined ? { sessions } : {}),
        ...(!byDays && f.planPt ? { pt: true } : {}),
        ...(Object.keys(cleanLevelPrices).length > 0 ? { levelPrices: cleanLevelPrices } : {}),
      };
    }

    const fields = {
      name: f.name.trim(),
      price: f.price,
      cost: f.cost,
      categoryId: f.categoryId || undefined,
      unit: f.unit.trim(),
      barcode: f.barcode.trim() || undefined,
      trackStock: f.isPlan ? false : settings.modules.stock && f.trackStock,
      lowStock: f.isPlan ? 0 : f.lowStock,
      image: f.image || undefined,
      modifierGroupIds: f.modifierGroupIds,
      plan,
    };
    try {
      if (product) {
        await db.products.update(product.id, { ...fields, updatedAt: Date.now() });
      } else {
        const p: Product = { ...stamp(), ...fields, stock: 0, sortOrder: Date.now() };
        await db.products.add(p);
        // Tồn đầu kỳ đi qua sổ kho như mọi biến động khác
        if (p.trackStock && f.stock > 0) await adjustStock(p.id, f.stock, 'Tồn đầu kỳ');
      }
      onClose();
    } catch (e) {
      toastError(e);
    }
  };

  const remove = async () => {
    if (!product) return;
    const ok = await confirmDialog({
      title: `Xóa “${product.name}”?`,
      message: 'Các đơn đã bán vẫn giữ nguyên.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    await db.products.update(product.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    toast(`Đã xóa “${product.name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        await db.products.update(product.id, { deletedAt: undefined, updatedAt: Date.now() });
      },
    });
    onClose();
  };

  return (
    <>
      <Modal
        title={
          f.isPlan
            ? product
              ? 'Sửa gói hội viên'
              : 'Thêm gói hội viên'
            : product
              ? 'Sửa hàng hóa'
              : 'Thêm hàng hóa'
        }
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            {product && (
              <button className="btn-secondary text-red-600" onClick={remove} aria-label="Xóa">
                <Icon name="trash" size={20} />
              </button>
            )}
            <button className="btn-primary flex-1" onClick={save}>
              Lưu
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label={f.isPlan ? 'Tên gói' : 'Tên'}>
            <input
              className="input"
              autoFocus={!product}
              value={f.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder={f.isPlan ? 'Ví dụ: Gói 1 tháng' : 'Ví dụ: Cà phê sữa'}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Giá bán">
              <MoneyInput value={f.price} onChange={(n) => set('price', n)} />
            </Field>
            <Field label="Giá vốn" hint="Để tính lãi. Không rõ thì bỏ trống.">
              <MoneyInput value={f.cost} onChange={(n) => set('cost', n)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Danh mục">
              <select className="input" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                <option value="">Không có</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Đơn vị">
              <input className="input" value={f.unit} onChange={(e) => set('unit', e.target.value)} placeholder="ly, cái, kg" />
            </Field>
          </div>

          {settings.modules.barcode && (
            <Field label="Mã vạch">
              <div className="flex gap-2">
                <input
                  className="input"
                  inputMode="numeric"
                  value={f.barcode}
                  onChange={(e) => set('barcode', e.target.value)}
                />
                {scannerSupported() && (
                  <button type="button" className="btn-icon bg-stone-100" onClick={() => setScanning(true)} aria-label="Quét">
                    <Icon name="scan" />
                  </button>
                )}
              </div>
            </Field>
          )}

          {showPlanOption && (
            <div className="rounded-xl bg-stone-50 px-3">
              <Toggle checked={f.isPlan} onChange={togglePlan} label="Đây là gói tập" />
              {f.isPlan && (
                <div className="flex flex-col gap-3 pb-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['months', 'days'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        className={`min-h-11 rounded-xl border text-sm font-medium ${f.planUnit === u ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-stone-200 bg-white text-stone-700'}`}
                        onClick={() => set('planUnit', u)}
                      >
                        {u === 'months' ? 'Tính theo tháng' : 'Tính theo ngày'}
                      </button>
                    ))}
                  </div>
                  {f.planUnit === 'days' ? (
                    <Field label="Số ngày" hint="Vé ngày = 1, vé tuần = 7">
                      <input
                        className="input text-right tabular-nums"
                        inputMode="numeric"
                        value={f.planDays}
                        onChange={(e) => set('planDays', e.target.value.replace(/\D/g, ''))}
                        placeholder="1"
                      />
                    </Field>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Số tháng">
                          <input
                            className="input text-right tabular-nums"
                            inputMode="numeric"
                            value={f.planMonths}
                            onChange={(e) => set('planMonths', e.target.value.replace(/\D/g, ''))}
                            placeholder="1"
                          />
                        </Field>
                        <Field label="Số buổi" hint="Để trống = không giới hạn buổi">
                          <input
                            className="input text-right tabular-nums"
                            inputMode="numeric"
                            value={f.planSessions}
                            onChange={(e) => set('planSessions', e.target.value.replace(/\D/g, ''))}
                            placeholder="Không giới hạn"
                          />
                        </Field>
                      </div>
                      {(f.planSessions.trim() !== '' || f.planPt) && (
                        <Toggle
                          checked={f.planPt}
                          onChange={(v) => set('planPt', v)}
                          label="Gói PT (có huấn luyện viên kèm)"
                          hint="Cần nhập số buổi ở trên; điểm danh vào phòng không trừ buổi gói này."
                        />
                      )}
                    </>
                  )}
                  {memberLevels.length > 0 && (
                    <div>
                      <span className="label">Giá theo cấp độ (để trống = giá chung)</span>
                      <div className="grid grid-cols-2 gap-3">
                        {memberLevels.map((lvl) => (
                          <Field key={lvl} label={lvl}>
                            <MoneyInput
                              value={f.levelPrices[lvl] ?? 0}
                              placeholder={f.price ? fmt(f.price) : 'Giá chung'}
                              onChange={(n) =>
                                set('levelPrices', {
                                  ...f.levelPrices,
                                  [lvl]: n,
                                })
                              }
                            />
                          </Field>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {settings.modules.stock && !f.isPlan && (
            <div className="rounded-xl bg-stone-50 px-3">
              <Toggle checked={f.trackStock} onChange={(v) => set('trackStock', v)} label="Theo dõi tồn kho" />
              {f.trackStock && (
                <div className="grid grid-cols-2 gap-3 pb-3">
                  {!product && (
                    <Field label="Tồn hiện có">
                      <MoneyInput value={f.stock} onChange={(n) => set('stock', n)} />
                    </Field>
                  )}
                  <Field label="Báo sắp hết khi còn">
                    <MoneyInput value={f.lowStock} onChange={(n) => set('lowStock', n)} />
                  </Field>
                </div>
              )}
            </div>
          )}

          {settings.modules.modifiers && groups.length > 0 && (
            <div>
              <span className="label">Tùy chọn khi bán</span>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => {
                  const on = f.modifierGroupIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={on}
                      className={`chip ${on ? 'chip-on' : ''}`}
                      onClick={() =>
                        set(
                          'modifierGroupIds',
                          on ? f.modifierGroupIds.filter((x) => x !== g.id) : [...f.modifierGroupIds, g.id],
                        )
                      }
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <span className="label">Ảnh (không bắt buộc)</span>
            <div className="flex items-center gap-3">
              {f.image && <img src={f.image} alt="" className="h-16 w-16 rounded-xl object-cover" />}
              <label className="btn-secondary cursor-pointer">
                {f.image ? 'Đổi ảnh' : 'Chọn ảnh'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) readImage(file).then((d) => set('image', d), toastError);
                  }}
                />
              </label>
              {f.image && (
                <button type="button" className="btn-secondary" onClick={() => set('image', '')}>
                  Bỏ ảnh
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>
      {scanning && (
        <BarcodeScanner
          onClose={() => setScanning(false)}
          onDetect={(code) => {
            set('barcode', code);
            setScanning(false);
          }}
        />
      )}
    </>
  );
}
