import { useState } from 'react';
import { useCategories, useModifierGroups, useSettings } from '../../db/hooks';
import { db, type Product } from '../../db/schema';
import { adjustStock } from '../../domain/stock';
import { stamp } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Field, MoneyInput, readImage, Toggle } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { BarcodeScanner, scannerSupported } from '../pos/BarcodeScanner';

export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const settings = useSettings();
  const categories = useCategories() ?? [];
  const groups = useModifierGroups() ?? [];
  const [f, setF] = useState({
    name: product?.name ?? '',
    price: product?.price ?? 0,
    cost: product?.cost ?? 0,
    categoryId: product?.categoryId ?? '',
    unit: product?.unit ?? (settings.businessType === 'retail' ? 'cái' : 'ly'),
    barcode: product?.barcode ?? '',
    trackStock: product?.trackStock ?? settings.modules.stock,
    stock: 0,
    lowStock: product?.lowStock ?? 0,
    image: product?.image ?? '',
    modifierGroupIds: product?.modifierGroupIds ?? [],
  });
  const [scanning, setScanning] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const save = async () => {
    if (!f.name.trim()) return toast('Chưa nhập tên', 'error');
    const fields = {
      name: f.name.trim(),
      price: f.price,
      cost: f.cost,
      categoryId: f.categoryId || undefined,
      unit: f.unit.trim(),
      barcode: f.barcode.trim() || undefined,
      trackStock: settings.modules.stock && f.trackStock,
      lowStock: f.lowStock,
      image: f.image || undefined,
      modifierGroupIds: f.modifierGroupIds,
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
        title={product ? 'Sửa hàng hóa' : 'Thêm hàng hóa'}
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
          <Field label="Tên">
            <input
              className="input"
              autoFocus={!product}
              value={f.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Ví dụ: Cà phê sữa"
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

          {settings.modules.stock && (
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
