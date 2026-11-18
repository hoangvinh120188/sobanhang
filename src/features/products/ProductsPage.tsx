import { useState } from 'react';
import { useCategories, useModifierGroups, useProducts, useSettings } from '../../db/hooks';
import { db, quickNotesForCategory, type Category, type ModifierGroup, type Product } from '../../db/schema';
import { fmt, vnd } from '../../domain/money';
import { matches, stamp, uid } from '../../domain/util';
import { confirmDialog, toast } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox, Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { ProductForm } from './ProductForm';

type Tab = 'products' | 'categories' | 'modifiers';

export function ProductsPage() {
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('products');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [editingCat, setEditingCat] = useState<Category | 'new' | null>(null);
  const [editingGroup, setEditingGroup] = useState<ModifierGroup | 'new' | null>(null);

  const tabs: [Tab, string][] = [
    ['products', 'Hàng hóa'],
    ['categories', 'Danh mục'],
    ...(settings.modules.modifiers ? ([['modifiers', 'Tùy chọn']] as [Tab, string][]) : []),
  ];

  const add = () =>
    tab === 'products' ? setEditing('new') : tab === 'categories' ? setEditingCat('new') : setEditingGroup('new');

  return (
    <Page
      title="Hàng hóa"
      actions={
        <button className="btn-primary mr-2 shrink-0 px-3 whitespace-nowrap" onClick={add}>
          <Icon name="plus" size={20} /> Thêm
        </button>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            {tabs.map(([id, label]) => (
              <button key={id} className={`chip ${tab === id ? 'chip-on' : ''}`} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          {tab === 'products' && <SearchBox value={q} onChange={setQ} placeholder="Tìm hàng hóa" />}
        </div>
      }
    >
      {tab === 'products' && <ProductList q={q} onEdit={setEditing} />}
      {tab === 'categories' && <CategoryList onEdit={setEditingCat} />}
      {tab === 'modifiers' && <GroupList onEdit={setEditingGroup} />}

      {editing && <ProductForm product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {editingCat && (
        <CategoryForm category={editingCat === 'new' ? undefined : editingCat} onClose={() => setEditingCat(null)} />
      )}
      {editingGroup && (
        <GroupForm group={editingGroup === 'new' ? undefined : editingGroup} onClose={() => setEditingGroup(null)} />
      )}
    </Page>
  );
}

function ProductList({ q, onEdit }: { q: string; onEdit: (p: Product) => void }) {
  const products = useProducts();
  const categories = useCategories() ?? [];
  if (!products) return null;
  const list = products.filter((p) => matches(`${p.name} ${p.barcode ?? ''}`, q));
  if (products.length === 0) return <Empty>Chưa có hàng hóa. Bấm “Thêm” để tạo món đầu tiên.</Empty>;
  if (list.length === 0) return <Empty>Không tìm thấy.</Empty>;
  const catName = (id?: string) => categories.find((c) => c.id === id)?.name;
  return (
    <div className="card divide-y divide-stone-100">
      {list.map((p) => (
        <button
          key={p.id}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
          onClick={() => onEdit(p)}
        >
          {p.image && <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-stone-900">{p.name}</span>
            <span className="block truncate text-sm text-stone-500">
              {[catName(p.categoryId), p.trackStock ? `Tồn ${fmt(p.stock)} ${p.unit}` : null].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="font-medium text-stone-900 tabular-nums">{vnd(p.price)}</span>
        </button>
      ))}
    </div>
  );
}

function CategoryList({ onEdit }: { onEdit: (c: Category) => void }) {
  const categories = useCategories();
  const products = useProducts() ?? [];
  if (!categories) return null;
  if (categories.length === 0) return <Empty>Chưa có danh mục. Danh mục giúp tìm món nhanh hơn khi bán.</Empty>;
  return (
    <div className="card divide-y divide-stone-100">
      {categories.map((c) => (
        <button
          key={c.id}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left transition-colors duration-150 hover:bg-stone-50"
          onClick={() => onEdit(c)}
        >
          <span className="flex-1 font-medium text-stone-900">{c.name}</span>
          <span className="text-sm text-stone-500">{products.filter((p) => p.categoryId === c.id).length} món</span>
          <Icon name="right" size={18} className="text-stone-500" />
        </button>
      ))}
    </div>
  );
}

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const settings = useSettings();
  const [name, setName] = useState(category?.name ?? '');
  const [customNotes, setCustomNotes] = useState<string[] | undefined>(category?.quickNotes);
  const [newQuickNote, setNewQuickNote] = useState('');

  const appliedNotes = quickNotesForCategory({ name, quickNotes: customNotes }, settings);
  const isCustom = customNotes !== undefined;

  const addQuickNote = () => {
    const v = newQuickNote.trim();
    if (!v) return;
    if (v.length > 30) {
      toast('Ghi chú tối đa 30 ký tự', 'error');
      return;
    }
    if (appliedNotes.some((q) => q.toLowerCase() === v.toLowerCase())) {
      toast('Ghi chú này đã có rồi', 'error');
      return;
    }
    setCustomNotes([...appliedNotes, v]);
    setNewQuickNote('');
  };

  const removeQuickNote = (index: number) => {
    setCustomNotes(appliedNotes.filter((_, i) => i !== index));
  };

  const save = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return toast('Chưa nhập tên', 'error');
    const now = Date.now();
    if (category) {
      const patch: Partial<Category> = { name: trimmedName, updatedAt: now };
      if (customNotes !== undefined) patch.quickNotes = customNotes;
      else if (category.quickNotes !== undefined) patch.quickNotes = undefined;
      await db.categories.update(category.id, patch);
    } else {
      const doc: Category = { ...stamp(now), name: trimmedName, sortOrder: now };
      if (customNotes !== undefined) doc.quickNotes = customNotes;
      await db.categories.add(doc);
    }
    onClose();
  };
  const remove = async () => {
    if (!category) return;
    const ok = await confirmDialog({
      title: `Xóa danh mục “${category.name}”?`,
      message: 'Các món trong danh mục vẫn còn, chỉ không thuộc danh mục nào.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    const productIds: string[] = [];
    await db.transaction('rw', db.categories, db.products, async () => {
      await db.categories.update(category.id, { deletedAt: Date.now(), updatedAt: Date.now() });
      const inCat = await db.products.where('categoryId').equals(category.id).toArray();
      for (const p of inCat) productIds.push(p.id);
      await db.products.where('categoryId').equals(category.id).modify({ categoryId: undefined, updatedAt: Date.now() });
    });
    toast(`Đã xóa “${category.name}”`, 'ok', {
      label: 'Hoàn tác',
      run: async () => {
        const now = Date.now();
        await db.transaction('rw', db.categories, db.products, async () => {
          await db.categories.update(category.id, { deletedAt: undefined, updatedAt: now });
          if (productIds.length > 0) {
            await db.products.where('id').anyOf(productIds).modify({ categoryId: category.id, updatedAt: now });
          }
        });
      },
    });
    onClose();
  };
  return (
    <Modal
      title={category ? 'Sửa danh mục' : 'Thêm danh mục'}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          {category && (
            <button type="button" className="btn-secondary text-red-600" onClick={remove} aria-label="Xóa">
              <Icon name="trash" size={20} />
            </button>
          )}
          <button type="button" className="btn-primary flex-1" onClick={save}>
            Lưu
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tên danh mục">
          <input
            className="input"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder="Ví dụ: Cà phê"
          />
        </Field>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="label mb-0">Ghi chú nhanh cho nhóm này</span>
            <button
              type="button"
              className="btn-ghost px-3 text-sm"
              disabled={!isCustom}
              onClick={() => setCustomNotes(undefined)}
            >
              Dùng mặc định
            </button>
          </div>
          {appliedNotes.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {appliedNotes.map((q, i) => (
                <span key={`${q}-${i}`} className="chip min-h-11 max-w-full shrink gap-1 pr-1 pl-4">
                  <span className="min-w-0 truncate">{q}</span>
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-900"
                    aria-label={`Xóa ghi chú ${q}`}
                    onClick={() => removeQuickNote(i)}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500">Chưa có ghi chú nhanh nào.</p>
          )}
          <div className="flex gap-2">
            <input
              className="input min-w-0 flex-1"
              maxLength={30}
              aria-label="Ghi chú nhanh mới"
              placeholder="Thêm ghi chú nhanh"
              value={newQuickNote}
              onChange={(e) => setNewQuickNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addQuickNote();
                }
              }}
            />
            <button type="button" className="btn-secondary shrink-0" disabled={!newQuickNote.trim()} onClick={addQuickNote}>
              Thêm
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function GroupList({ onEdit }: { onEdit: (g: ModifierGroup) => void }) {
  const groups = useModifierGroups();
  if (!groups) return null;
  if (groups.length === 0)
    return <Empty>Chưa có tùy chọn. Tạo nhóm như “Size” hay “Topping” rồi gắn vào món.</Empty>;
  return (
    <div className="card divide-y divide-stone-100">
      {groups.map((g) => (
        <button
          key={g.id}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-stone-50"
          onClick={() => onEdit(g)}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-stone-900">
              {g.name} <span className="text-sm font-normal text-stone-500">({g.multi ? 'chọn nhiều' : 'chọn một'})</span>
            </span>
            <span className="block truncate text-sm text-stone-500">{g.options.map((o) => o.name).join(', ')}</span>
          </span>
          <Icon name="right" size={18} className="text-stone-500" />
        </button>
      ))}
    </div>
  );
}

function GroupForm({ group, onClose }: { group?: ModifierGroup; onClose: () => void }) {
  const [name, setName] = useState(group?.name ?? '');
  const [multi, setMulti] = useState(group?.multi ?? false);
  const [options, setOptions] = useState(group?.options ?? [{ id: uid(), name: '', price: 0 }]);

  const save = async () => {
    const clean = options.map((o) => ({ ...o, name: o.name.trim() })).filter((o) => o.name);
    if (!name.trim()) return toast('Chưa nhập tên nhóm', 'error');
    if (clean.length === 0) return toast('Cần ít nhất một lựa chọn', 'error');
    if (group) await db.modifierGroups.update(group.id, { name: name.trim(), multi, options: clean, updatedAt: Date.now() });
    else await db.modifierGroups.add({ ...stamp(), name: name.trim(), multi, options: clean });
    onClose();
  };
  const remove = async () => {
    if (!group) return;
    if (!(await confirmDialog({ title: `Xóa nhóm “${group.name}”?`, okText: 'Xóa', danger: true }))) return;
    await db.modifierGroups.update(group.id, { deletedAt: Date.now(), updatedAt: Date.now() });
    onClose();
  };

  return (
    <Modal
      title={group ? 'Sửa tùy chọn' : 'Thêm tùy chọn'}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          {group && (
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
        <Field label="Tên nhóm">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Size, Topping, Đường đá" />
        </Field>
        <Toggle checked={multi} onChange={setMulti} label="Cho chọn nhiều" hint="Bật cho topping. Tắt cho size." />
        <div>
          <span className="label">Các lựa chọn và giá cộng thêm</span>
          <div className="flex flex-col gap-2">
            {options.map((o, i) => (
              <div key={o.id} className="flex gap-2">
                <input
                  className="input min-w-0 flex-1"
                  placeholder="Tên"
                  value={o.name}
                  onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                <MoneyInput
                  className="max-w-28"
                  value={o.price}
                  onChange={(n) => setOptions(options.map((x, j) => (j === i ? { ...x, price: n } : x)))}
                />
                <button className="btn-icon" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label="Bỏ">
                  <Icon name="x" size={18} />
                </button>
              </div>
            ))}
            <button className="btn-secondary" onClick={() => setOptions([...options, { id: uid(), name: '', price: 0 }])}>
              + Thêm lựa chọn
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
