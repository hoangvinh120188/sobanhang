import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  reorderCategories,
  reorderProducts,
  useCategories,
  useModifierGroups,
  useProducts,
  useSettings,
} from '../../db/hooks';
import { db, quickNotesForCategory, type Category, type ModifierGroup, type Product } from '../../db/schema';
import { isDayPlan } from '../../domain/membership';
import { fmt, vnd } from '../../domain/money';
import { moveItem } from '../../domain/reorder';
import { matches, stamp, uid } from '../../domain/util';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Empty, Field, MoneyInput, SearchBox, Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { ProductForm } from './ProductForm';

type Tab = 'plans' | 'products' | 'categories' | 'modifiers';

export function ProductsPage() {
  const settings = useSettings();
  const isGym = settings.businessType === 'gym';
  const products = useProducts();
  const categories = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [sortingTab, setSortingTab] = useState<Tab | null>(null);
  const [editing, setEditing] = useState<Product | 'new' | 'new-plan' | null>(null);
  const [editingCat, setEditingCat] = useState<Category | 'new' | null>(null);
  const [editingGroup, setEditingGroup] = useState<ModifierGroup | 'new' | null>(null);

  const paramTab = searchParams.get('tab');
  const tab: Tab =
    paramTab === 'plans' && isGym
      ? 'plans'
      : paramTab === 'categories'
        ? 'categories'
        : paramTab === 'modifiers' && settings.modules.modifiers
          ? 'modifiers'
          : paramTab === 'products'
            ? 'products'
            : isGym
              ? 'plans'
              : 'products';

  const setTab = (next: Tab) => {
    setSortingTab(null);
    setSearchParams({ tab: next }, { replace: true });
  };

  const scopedPlans = (products ?? []).filter((p) => !!p.plan);
  const scopedProducts = isGym ? (products ?? []).filter((p) => !p.plan) : (products ?? []);
  const canSort =
    tab === 'plans'
      ? scopedPlans.length >= 2
      : tab === 'products'
        ? scopedProducts.length >= 2
        : tab === 'categories'
          ? (categories ?? []).length >= 2
          : false;
  const sorting = sortingTab === tab && canSort;

  const startSort = () => {
    setQ('');
    setSortingTab(tab);
  };
  const stopSort = () => setSortingTab(null);

  const tabs: [Tab, string][] = [
    ...(isGym ? ([['plans', 'Gói hội viên']] as [Tab, string][]) : []),
    ['products', 'Hàng hóa'],
    ['categories', 'Danh mục'],
    ...(settings.modules.modifiers ? ([['modifiers', 'Tùy chọn']] as [Tab, string][]) : []),
  ];

  const add = () =>
    tab === 'plans'
      ? setEditing('new-plan')
      : tab === 'products'
        ? setEditing('new')
        : tab === 'categories'
          ? setEditingCat('new')
          : setEditingGroup('new');

  return (
    <Page
      title={isGym ? (tab === 'plans' ? 'Gói hội viên' : 'Gói & Hàng hóa') : 'Hàng hóa'}
      actions={
        <div className="mr-2 flex shrink-0 items-center gap-2">
          {sorting ? (
            <button type="button" className="btn-primary shrink-0 px-4 whitespace-nowrap" onClick={stopSort}>
              <Icon name="check" size={20} /> Xong
            </button>
          ) : (
            <>
              {canSort && (
                <button type="button" className="btn-secondary shrink-0 px-3 whitespace-nowrap" onClick={startSort}>
                  Sắp xếp
                </button>
              )}
              <button type="button" className="btn-primary shrink-0 px-3 whitespace-nowrap" onClick={add}>
                <Icon name="plus" size={20} /> Thêm
              </button>
            </>
          )}
        </div>
      }
      toolbar={
        <div className="flex flex-col gap-3">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {tabs.map(([id, label]) => (
              <button key={id} className={`chip ${tab === id ? 'chip-on' : ''}`} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          {sorting ? (
            <p className="text-sm text-stone-600">
              Kéo giữ biểu tượng ⋮⋮ hoặc bấm mũi tên để đổi thứ tự hiển thị khi bán hàng.
            </p>
          ) : (
            (tab === 'plans' || tab === 'products') && (
              <SearchBox
                value={q}
                onChange={setQ}
                placeholder={tab === 'plans' ? 'Tìm gói hội viên' : 'Tìm hàng hóa'}
              />
            )
          )}
        </div>
      }
    >
      {tab === 'plans' && (
        <ProductList
          products={products}
          categories={categories ?? []}
          q={q}
          filterPlans="only"
          sorting={sorting}
          onEdit={setEditing}
        />
      )}
      {tab === 'products' && (
        <ProductList
          products={products}
          categories={categories ?? []}
          q={q}
          filterPlans={isGym ? 'exclude' : 'all'}
          sorting={sorting}
          onEdit={setEditing}
        />
      )}
      {tab === 'categories' && (
        <CategoryList categories={categories} products={products ?? []} sorting={sorting} onEdit={setEditingCat} />
      )}
      {tab === 'modifiers' && <GroupList onEdit={setEditingGroup} />}

      {editing && (
        <ProductForm
          product={editing === 'new' || editing === 'new-plan' ? undefined : editing}
          defaultIsPlan={editing === 'new-plan'}
          onClose={() => setEditing(null)}
        />
      )}
      {editingCat && (
        <CategoryForm category={editingCat === 'new' ? undefined : editingCat} onClose={() => setEditingCat(null)} />
      )}
      {editingGroup && (
        <GroupForm group={editingGroup === 'new' ? undefined : editingGroup} onClose={() => setEditingGroup(null)} />
      )}
    </Page>
  );
}

function planSubtitle(p: Product): string | null {
  if (!p.plan) return null;
  if (isDayPlan(p.plan)) return `Vé ${p.plan.days} ngày`;
  const parts: string[] = [];
  if (p.plan.sessions !== undefined) parts.push(`${p.plan.sessions} buổi`);
  parts.push(`${p.plan.months} tháng`);
  if (p.plan.pt) parts.push('Gói PT');
  return parts.join(' · ');
}

function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

function SortableList<T extends { id: string }>({
  items,
  onReorder,
  itemLabel,
  renderItem,
}: {
  items: T[];
  onReorder: (orderedIds: string[]) => Promise<void>;
  itemLabel: (item: T) => string;
  renderItem: (item: T) => ReactNode;
}) {
  const [drag, setDrag] = useState<{ activeId: string; draftIds: string[] } | null>(null);
  const [pendingIds, setPendingIds] = useState<string[] | null>(null);
  const dragRef = useRef<{ activeId: string; pointerId: number; startIds: string[]; draftIds: string[] } | null>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const saveSeqRef = useRef(0);

  const itemById = useMemo(() => new Map(items.map((x) => [x.id, x])), [items]);
  const itemIds = useMemo(() => items.map((x) => x.id), [items]);

  const validPendingIds =
    pendingIds && pendingIds.length === itemIds.length && pendingIds.every((id) => itemById.has(id))
      ? pendingIds
      : null;

  useEffect(() => {
    if (!pendingIds) return;
    if (!validPendingIds || sameOrder(pendingIds, itemIds)) {
      setPendingIds(null);
    }
  }, [pendingIds, validPendingIds, itemIds]);

  const validDragIds =
    drag && drag.draftIds.length === itemIds.length && drag.draftIds.every((id) => itemById.has(id))
      ? drag.draftIds
      : null;

  const displayIds = validDragIds ?? validPendingIds ?? itemIds;
  const displayItems = displayIds.map((id) => itemById.get(id)!).filter(Boolean);

  const commitOrder = async (nextIds: string[]) => {
    const seq = ++saveSeqRef.current;
    setPendingIds(nextIds);
    try {
      await onReorder(nextIds);
    } catch (e) {
      if (saveSeqRef.current === seq) setPendingIds(null);
      toastError(e);
    }
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const nextIds = moveItem(displayIds, index, index + delta);
    if (sameOrder(nextIds, displayIds)) return;
    void commitOrder(nextIds);
  };

  const startDrag = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      activeId: id,
      pointerId: e.pointerId,
      startIds: displayIds,
      draftIds: displayIds,
    };
    setDrag({ activeId: id, draftIds: displayIds });
  };

  const moveDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    const currentIndex = cur.draftIds.indexOf(cur.activeId);
    if (currentIndex < 0) return;

    const y = e.clientY;
    let targetIndex = currentIndex;

    // So với tâm từng dòng theo đúng hướng kéo để tránh nhấp nháy khi hai dòng khác chiều cao
    for (let i = 0; i < currentIndex; i++) {
      const el = rowRefs.current.get(cur.draftIds[i]);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        targetIndex = i;
        break;
      }
    }
    if (targetIndex === currentIndex) {
      for (let i = cur.draftIds.length - 1; i > currentIndex; i--) {
        const el = rowRefs.current.get(cur.draftIds[i]);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (y > rect.top + rect.height / 2) {
          targetIndex = i;
          break;
        }
      }
    }

    if (targetIndex !== currentIndex) {
      const nextDraft = moveItem(cur.draftIds, currentIndex, targetIndex);
      cur.draftIds = nextDraft;
      setDrag({ activeId: cur.activeId, draftIds: nextDraft });
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    dragRef.current = null;
    setDrag(null);
    if (!cancelled && !sameOrder(cur.draftIds, cur.startIds)) {
      void commitOrder(cur.draftIds);
    }
  };

  return (
    <div className="card divide-y divide-stone-100">
      {displayItems.map((item, idx) => {
        const isDragging = drag?.activeId === item.id;
        const label = itemLabel(item);
        return (
          <div
            key={item.id}
            ref={(el) => {
              if (el) rowRefs.current.set(item.id, el);
              else rowRefs.current.delete(item.id);
            }}
            className={`flex min-h-16 items-center gap-1.5 px-2 py-2 transition-colors duration-150 select-none ${
              isDragging
                ? 'relative z-10 rounded-xl bg-brand-50 shadow-md ring-2 ring-brand-600'
                : 'bg-white first:rounded-t-2xl last:rounded-b-2xl'
            }`}
          >
            <button
              type="button"
              className="inline-flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-stone-500 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-700 active:cursor-grabbing"
              aria-label={`Kéo để sắp xếp ${label}`}
              onPointerDown={(e) => startDrag(e, item.id)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
            >
              <Icon name="grip" size={20} />
            </button>
            <div className="min-w-0 flex-1">{renderItem(item)}</div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                className="btn-icon"
                disabled={idx === 0}
                aria-label={`Đưa ${label} lên`}
                onClick={() => moveStep(idx, -1)}
              >
                <Icon name="up" size={18} />
              </button>
              <button
                type="button"
                className="btn-icon"
                disabled={idx === displayItems.length - 1}
                aria-label={`Đưa ${label} xuống`}
                onClick={() => moveStep(idx, 1)}
              >
                <Icon name="down" size={18} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProductList({
  products,
  categories,
  q,
  filterPlans,
  sorting,
  onEdit,
}: {
  products: Product[] | undefined;
  categories: Category[];
  q: string;
  filterPlans: 'all' | 'only' | 'exclude';
  sorting: boolean;
  onEdit: (p: Product) => void;
}) {
  if (!products) return null;
  const scoped =
    filterPlans === 'only'
      ? products.filter((p) => !!p.plan)
      : filterPlans === 'exclude'
        ? products.filter((p) => !p.plan)
        : products;
  const list = sorting ? scoped : scoped.filter((p) => matches(`${p.name} ${p.barcode ?? ''}`, q));
  if (scoped.length === 0) {
    return (
      <Empty>
        {filterPlans === 'only'
          ? 'Chưa có gói hội viên nào. Bấm “Thêm” để tạo gói đầu tiên.'
          : 'Chưa có hàng hóa. Bấm “Thêm” để tạo món đầu tiên.'}
      </Empty>
    );
  }
  if (list.length === 0) return <Empty>Không tìm thấy.</Empty>;
  const catName = (id?: string) => categories.find((c) => c.id === id)?.name;

  if (sorting) {
    return (
      <SortableList
        items={scoped}
        onReorder={reorderProducts}
        itemLabel={(p) => p.name}
        renderItem={(p) => (
          <div className="flex items-center gap-2.5">
            {p.image && <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-stone-900">{p.name}</div>
              <div className="truncate text-sm text-stone-500">
                {[vnd(p.price), planSubtitle(p), catName(p.categoryId)].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
        )}
      />
    );
  }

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
              {[planSubtitle(p), catName(p.categoryId), p.trackStock ? `Tồn ${fmt(p.stock)} ${p.unit}` : null]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </span>
          <span className="font-medium text-stone-900 tabular-nums">{vnd(p.price)}</span>
        </button>
      ))}
    </div>
  );
}

function CategoryList({
  categories,
  products,
  sorting,
  onEdit,
}: {
  categories: Category[] | undefined;
  products: Product[];
  sorting: boolean;
  onEdit: (c: Category) => void;
}) {
  if (!categories) return null;
  if (categories.length === 0) return <Empty>Chưa có danh mục. Danh mục giúp tìm món nhanh hơn khi bán.</Empty>;
  const countInCat = (id: string) => products.filter((p) => p.categoryId === id).length;

  if (sorting) {
    return (
      <SortableList
        items={categories}
        onReorder={reorderCategories}
        itemLabel={(c) => c.name}
        renderItem={(c) => (
          <div className="min-w-0">
            <div className="truncate font-medium text-stone-900">{c.name}</div>
            <div className="truncate text-sm text-stone-500">{countInCat(c.id)} món</div>
          </div>
        )}
      />
    );
  }

  return (
    <div className="card divide-y divide-stone-100">
      {categories.map((c) => (
        <button
          key={c.id}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left transition-colors duration-150 hover:bg-stone-50"
          onClick={() => onEdit(c)}
        >
          <span className="flex-1 font-medium text-stone-900">{c.name}</span>
          <span className="text-sm text-stone-500">{countInCat(c.id)} món</span>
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
