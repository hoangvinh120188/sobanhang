import { useEffect, useState } from 'react';
import { KitchenSection } from '../../cloud/KitchenSection';
import { addMemberLevel, removeMemberLevel, renameMemberLevel, saveSettings, useSettings } from '../../db/hooks';
import {
  BUSINESS_LABELS,
  expenseCategoriesOf,
  MODULE_PRESETS,
  quickNotesOf,
  type BusinessType,
  type Modules,
} from '../../db/schema';
import { BANKS, bankReady } from '../../domain/vietqr';
import { bluetoothSupported, forgetPrinter } from '../../printing/escpos';
import { forgetUsbPrinter, usbSupported } from '../../printing/usb';
import { confirmDialog, toast, toastError } from '../../ui/dialogs';
import { Icon } from '../../ui/Icon';
import { Field, readImage, Toggle } from '../../ui/inputs';
import { Page } from '../../ui/Layout';
import { BankQrScan } from './BankQrScan';

const MODULE_INFO: [keyof Modules, string, string][] = [
  ['modifiers', 'Size, topping', 'Chọn size, thêm topping khi bấm món'],
  ['callNumber', 'Gọi số', 'Khách trả tiền trước, nhận số trên bill, làm xong gọi số'],
  ['tables', 'Bàn', 'Ghi đơn theo bàn, khách gọi thêm rồi tính tiền sau'],
  ['stock', 'Tồn kho', 'Nhập hàng, trừ kho khi bán, báo sắp hết'],
  ['barcode', 'Mã vạch', 'Quét mã vạch để thêm hàng vào đơn'],
  ['debt', 'Khách ghi nợ', 'Bán chịu, theo dõi và thu nợ'],
];

export function SettingsPage() {
  const s = useSettings();
  const knownBank = BANKS.some((b) => b.bin === s.bank.bin);
  const [scanningBankQr, setScanningBankQr] = useState(false);
  const [accountNo, setAccountNo] = useState(s.bank.accountNo);
  const [otherBin, setOtherBin] = useState(s.bank.bin === '0' ? '' : s.bank.bin);
  const [newQuickNote, setNewQuickNote] = useState('');
  const [newLevel, setNewLevel] = useState('');
  const [newExpenseCat, setNewExpenseCat] = useState('');
  const [showAdvancedModules, setShowAdvancedModules] = useState(false);
  const showKitchen =
    s.businessType === 'cart' || s.businessType === 'cafe' || !!s.kitchenTicket || !!s.kitchenScreen;
  const showQuickNotes = (s.businessType !== 'retail' && s.businessType !== 'gym') || s.quickNotes !== undefined;
  const quickNotes = quickNotesOf(s);
  const memberLevels = s.memberLevels ?? [];
  const expenseCategories = expenseCategoriesOf(s);

  useEffect(() => {
    setAccountNo(s.bank.accountNo);
  }, [s.bank.accountNo]);

  useEffect(() => {
    setOtherBin(s.bank.bin === '0' ? '' : s.bank.bin);
  }, [s.bank.bin]);

  const addQuickNote = async () => {
    const v = newQuickNote.trim();
    if (!v) return;
    if (v.length > 30) {
      toast('Ghi chú tối đa 30 ký tự', 'error');
      return;
    }
    if (quickNotes.some((q) => q.toLowerCase() === v.toLowerCase())) {
      toast('Ghi chú này đã có rồi', 'error');
      return;
    }
    await saveSettings({ quickNotes: [...quickNotes, v] });
    setNewQuickNote('');
  };

  const removeQuickNote = async (q: string) => {
    await saveSettings({ quickNotes: quickNotes.filter((x) => x !== q) });
  };

  const resetQuickNotes = async () => {
    await saveSettings({ quickNotes: undefined });
  };

  const addExpenseCat = async () => {
    const v = newExpenseCat.trim();
    if (!v) return;
    if (v.length > 30) {
      toast('Tên loại chi tối đa 30 ký tự', 'error');
      return;
    }
    if (expenseCategories.some((c) => c.toLowerCase() === v.toLowerCase())) {
      toast('Loại chi này đã có rồi', 'error');
      return;
    }
    await saveSettings({ expenseCategories: [...expenseCategories, v] });
    setNewExpenseCat('');
  };

  const removeExpenseCat = async (cat: string) => {
    await saveSettings({ expenseCategories: expenseCategories.filter((x) => x !== cat) });
  };

  const resetExpenseCats = async () => {
    await saveSettings({ expenseCategories: undefined });
  };

  const handleAddLevel = async () => {
    try {
      await addMemberLevel(newLevel);
      setNewLevel('');
    } catch (e) {
      toastError(e);
    }
  };

  const handleRenameLevel = async (oldName: string, input: HTMLInputElement) => {
    const next = input.value.trim();
    if (!next) {
      input.value = oldName;
      return;
    }
    if (next === oldName) {
      input.value = oldName;
      return;
    }
    try {
      await renameMemberLevel(oldName, next);
      toast(`Đã đổi sang “${next}”`);
    } catch (e) {
      input.value = oldName;
      toastError(e);
    }
  };

  const handleRemoveLevel = async (name: string) => {
    const ok = await confirmDialog({
      title: `Xóa cấp độ “${name}”?`,
      message: 'Giá riêng của cấp độ này trên các gói sẽ bị bỏ, hội viên thuộc cấp này sẽ thành chưa xếp cấp.',
      okText: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeMemberLevel(name);
      toast(`Đã xóa cấp độ “${name}”`);
    } catch (e) {
      toastError(e);
    }
  };

  const changeType = async (type: BusinessType) => {
    if (type === s.businessType) return;
    const ok = await confirmDialog({
      title: `Đổi sang “${BUSINESS_LABELS[type]}”?`,
      message: 'Các tính năng bên dưới sẽ bật/tắt theo loại hình mới. Dữ liệu không bị mất.',
    });
    if (ok) await saveSettings({ businessType: type, modules: { ...MODULE_PRESETS[type] } });
  };

  return (
    <Page title="Cài đặt" back="/more">
      <div className="flex flex-col gap-3">
        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-medium text-stone-900">Thông tin tiệm (in trên hóa đơn)</h2>
          <Field label="Tên tiệm">
            <input className="input" defaultValue={s.shopName} onBlur={(e) => saveSettings({ shopName: e.target.value.trim() || s.shopName })} />
          </Field>
          <Field label="Địa chỉ">
            <input className="input" defaultValue={s.address} onBlur={(e) => saveSettings({ address: e.target.value.trim() })} />
          </Field>
          <Field label="Số điện thoại">
            <input className="input" inputMode="tel" defaultValue={s.phone} onBlur={(e) => saveSettings({ phone: e.target.value.trim() })} />
          </Field>
          <Field label="Lời chào cuối hóa đơn">
            <input className="input" defaultValue={s.receiptFooter} onBlur={(e) => saveSettings({ receiptFooter: e.target.value.trim() })} />
          </Field>
          <div>
            <span className="label">Logo</span>
            <div className="flex items-center gap-3">
              {s.logo && <img src={s.logo} alt="Logo" className="h-16 w-16 rounded-xl object-contain ring-1 ring-stone-200" />}
              <label className="btn-secondary cursor-pointer">
                {s.logo ? 'Đổi logo' : 'Chọn logo'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readImage(file, 240).then((logo) => saveSettings({ logo }), toastError);
                  }}
                />
              </label>
              {s.logo && (
                <button className="btn-secondary" onClick={() => saveSettings({ logo: undefined })}>
                  Bỏ
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-medium text-stone-900">Tài khoản nhận chuyển khoản</h2>
          <p className="text-sm text-stone-500">
            Để hiện mã QR đúng số tiền khi khách chuyển khoản. Thông tin chỉ lưu trên máy này.
          </p>
          <button type="button" className="btn-secondary" onClick={() => setScanningBankQr(true)}>
            <Icon name="scan" size={20} /> Quét mã QR nhận tiền
          </button>
          <Field label="Ngân hàng">
            <select
              className="input"
              value={knownBank ? s.bank.bin : s.bank.bin ? 'other' : ''}
              onChange={(e) => {
                const nextBank = { ...s.bank, bin: e.target.value === 'other' ? '0' : e.target.value };
                delete nextBank.reference;
                void saveSettings({ bank: nextBank });
              }}
            >
              <option value="">Chưa chọn</option>
              {BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
              <option value="other">Ngân hàng khác (nhập mã BIN)</option>
            </select>
          </Field>
          {!knownBank && s.bank.bin !== '' && (
            <Field label="Mã BIN ngân hàng (6 số)">
              <input
                className="input"
                inputMode="numeric"
                maxLength={6}
                value={otherBin}
                onChange={(e) => setOtherBin(e.target.value)}
                onBlur={() => {
                  const nextBin = otherBin.trim() || '0';
                  if (nextBin !== s.bank.bin) {
                    const nextBank = { ...s.bank, bin: nextBin };
                    delete nextBank.reference;
                    void saveSettings({ bank: nextBank });
                  }
                }}
              />
            </Field>
          )}
          <Field label="Số tài khoản">
            <input
              className="input"
              inputMode="numeric"
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              onBlur={() => {
                const nextAccountNo = accountNo.replace(/\s/g, '');
                setAccountNo(nextAccountNo);
                if (nextAccountNo !== s.bank.accountNo) {
                  const nextBank = { ...s.bank, accountNo: nextAccountNo };
                  delete nextBank.reference;
                  void saveSettings({ bank: nextBank });
                }
              }}
            />
          </Field>
          <Field label="Tên chủ tài khoản">
            <input
              className="input uppercase"
              defaultValue={s.bank.accountName}
              onBlur={(e) => saveSettings({ bank: { ...s.bank, accountName: e.target.value.trim().toUpperCase() } })}
            />
          </Field>
          <p className={`text-sm font-medium ${bankReady(s.bank) ? 'text-stone-700' : 'text-stone-500'}`}>
            {bankReady(s.bank)
              ? '✓ Đã đủ thông tin. Hãy bán thử một đơn chuyển khoản và quét mã bằng app ngân hàng để kiểm tra.'
              : 'Chưa đủ thông tin để tạo mã QR.'}
          </p>
        </section>

        <section className="card flex flex-col gap-3 p-4">
          <h2 className="font-medium text-stone-900">In hóa đơn</h2>
          <div>
            <span className="label">Khổ giấy máy in</span>
            <div className="flex gap-2">
              {([58, 80] as const).map((w) => (
                <button
                  key={w}
                  className={`chip min-h-11 flex-1 justify-center ${s.paperWidth === w ? 'chip-on' : ''}`}
                  onClick={() => saveSettings({ paperWidth: w })}
                >
                  {w} mm
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Tự in hóa đơn khi thu tiền</span>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'off' as const, label: 'Không' },
                ...(bluetoothSupported() ? [{ value: 'bluetooth' as const, label: 'Máy in Bluetooth' }] : []),
                ...(usbSupported() ? [{ value: 'usb' as const, label: 'Máy in USB' }] : []),
                { value: 'system' as const, label: 'Máy in thường' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  className={`chip min-h-11 justify-center ${(s.autoPrint ?? 'off') === opt.value ? 'chip-on' : ''}`}
                  onClick={() => saveSettings({ autoPrint: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {showKitchen && (
            <Toggle
              label="Phiếu báo bếp"
              hint="In món khách gọi cho bếp, pha chế (không có giá)"
              checked={!!s.kitchenTicket}
              onChange={(v) => saveSettings({ kitchenTicket: v })}
            />
          )}
          <button
            className="btn-secondary"
            onClick={() => {
              forgetPrinter();
              void forgetUsbPrinter();
              toast('Lần in tới sẽ hỏi chọn lại máy in');
            }}
          >
            Chọn lại máy in
          </button>
        </section>

        {showKitchen && <KitchenSection />}

        <section className="card p-4">
          <h2 className="font-medium text-stone-900">Loại hình tiệm</h2>
          <div className="mt-2 flex flex-col gap-2">
            {(Object.keys(BUSINESS_LABELS) as BusinessType[]).map((t) => (
              <button
                key={t}
                aria-pressed={s.businessType === t}
                className={`min-h-12 rounded-xl border-2 px-4 text-left font-medium transition-colors duration-150 ${s.businessType === t ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white'}`}
                onClick={() => changeType(t)}
              >
                {BUSINESS_LABELS[t]}
              </button>
            ))}
          </div>
          {s.businessType === 'cafe' && (
            <div className="mt-4">
              <span className="label">Cách phục vụ</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!!s.modules.callNumber && !s.modules.tables}
                  className={`min-h-12 rounded-xl border-2 px-3 py-2 text-left text-sm font-medium transition-colors duration-150 ${
                    s.modules.callNumber && !s.modules.tables
                      ? 'border-brand-600 bg-brand-50 text-stone-900'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                  onClick={() => saveSettings({ modules: { ...s.modules, callNumber: true, tables: false } })}
                >
                  Gọi số (trả trước)
                </button>
                <button
                  type="button"
                  aria-pressed={!!s.modules.tables && !s.modules.callNumber}
                  className={`min-h-12 rounded-xl border-2 px-3 py-2 text-left text-sm font-medium transition-colors duration-150 ${
                    s.modules.tables && !s.modules.callNumber
                      ? 'border-brand-600 bg-brand-50 text-stone-900'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                  onClick={() => saveSettings({ modules: { ...s.modules, tables: true, callNumber: false } })}
                >
                  Ngồi bàn (tính sau)
                </button>
              </div>
            </div>
          )}
          <div className="mt-4">
            <button
              type="button"
              aria-expanded={showAdvancedModules}
              className="btn-secondary w-full justify-between"
              onClick={() => setShowAdvancedModules((v) => !v)}
            >
              <span>Tùy chỉnh tính năng nâng cao</span>
              <Icon name={showAdvancedModules ? 'up' : 'down'} size={18} className="text-stone-500" />
            </button>
            {showAdvancedModules && (
              <div className="mt-3 divide-y divide-stone-100">
                {MODULE_INFO.map(([key, label, hint]) => (
                  <Toggle
                    key={key}
                    label={label}
                    hint={hint}
                    checked={!!s.modules[key]}
                    onChange={(v) => saveSettings({ modules: { ...s.modules, [key]: v } })}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {s.businessType === 'gym' && (
          <section className="card p-4">
            <h2 className="mb-1 font-medium text-stone-900">Điểm danh</h2>
            <Toggle
              label="Điểm danh khi hội viên tới"
              hint="Tắt: gói tháng tự hết theo ngày, không cần điểm danh. Gói buổi vẫn cần điểm danh để trừ buổi."
              checked={!!s.gymCheckIn}
              onChange={(v) => saveSettings({ gymCheckIn: v })}
            />
          </section>
        )}

        {s.businessType === 'gym' && (
          <section className="card flex flex-col gap-3 p-4">
            <h2 className="font-medium text-stone-900">Cấp độ học viên</h2>
            <p className="text-sm text-stone-500">
              Để đặt giá gói khác nhau theo cấp độ (ví dụ Thường, Sinh viên, VIP). Không có cấp nào thì bán một giá chung.
            </p>
            {memberLevels.length > 0 ? (
              <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                {memberLevels.map((lvl) => (
                  <div key={lvl} className="flex min-h-14 items-center gap-2 py-1.5 pr-1.5 pl-3">
                    <input
                      className="input min-w-0 flex-1 border-transparent font-medium text-stone-900"
                      maxLength={30}
                      aria-label={`Tên cấp độ ${lvl}`}
                      defaultValue={lvl}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      onBlur={(e) => void handleRenameLevel(lvl, e.currentTarget)}
                    />
                    <button
                      type="button"
                      className="btn-icon text-red-600"
                      aria-label={`Xóa cấp độ ${lvl}`}
                      onClick={() => void handleRemoveLevel(lvl)}
                    >
                      <Icon name="trash" size={20} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-stone-500">Chưa có cấp độ nào.</p>
            )}
            <div className="flex gap-2">
              <input
                className="input min-w-0 flex-1"
                maxLength={30}
                aria-label="Cấp độ mới"
                placeholder="Thêm cấp độ (ví dụ: Sinh viên)"
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAddLevel()}
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                disabled={!newLevel.trim()}
                onClick={() => void handleAddLevel()}
              >
                Thêm
              </button>
            </div>
          </section>
        )}

        <section className="card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium text-stone-900">Loại chi tiền</h2>
            <button
              type="button"
              className="btn-ghost px-3 text-sm"
              disabled={s.expenseCategories === undefined}
              onClick={() => void resetExpenseCats()}
            >
              Về mặc định
            </button>
          </div>
          <p className="text-sm text-stone-500">Hiện sẵn khi ghi khoản chi ở mục Thu chi khác.</p>
          {expenseCategories.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {expenseCategories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-full border border-stone-300 bg-white pr-1 pl-4 text-sm font-medium text-stone-700"
                >
                  <span className="truncate">{cat}</span>
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-900"
                    aria-label={`Xóa loại chi ${cat}`}
                    onClick={() => void removeExpenseCat(cat)}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500">Chưa có loại chi nào.</p>
          )}
          <div className="flex gap-2">
            <input
              className="input min-w-0 flex-1"
              maxLength={30}
              aria-label="Loại chi mới"
              placeholder="Thêm loại chi (ví dụ: Quảng cáo)"
              value={newExpenseCat}
              onChange={(e) => setNewExpenseCat(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void addExpenseCat()}
            />
            <button
              type="button"
              className="btn-secondary shrink-0"
              disabled={!newExpenseCat.trim()}
              onClick={() => void addExpenseCat()}
            >
              Thêm
            </button>
          </div>
        </section>

        {showQuickNotes && (
          <section className="card flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-medium text-stone-900">Ghi chú nhanh</h2>
              <button
                type="button"
                className="btn-ghost px-3 text-sm"
                disabled={s.quickNotes === undefined}
                onClick={() => void resetQuickNotes()}
              >
                Về mặc định
              </button>
            </div>
            <p className="text-sm text-stone-500">
              Dùng cho món không có nhóm hoặc nhóm không đoán được. Muốn đặt riêng cho từng nhóm, vào Hàng hóa → Danh mục.
            </p>
            {quickNotes.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {quickNotes.map((q) => (
                  <span
                    key={q}
                    className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-full border border-stone-300 bg-white pr-1 pl-4 text-sm font-medium text-stone-700"
                  >
                    <span className="truncate">{q}</span>
                    <button
                      type="button"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-900"
                      aria-label={`Xóa ghi chú ${q}`}
                      onClick={() => void removeQuickNote(q)}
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
                onKeyDown={(e) => e.key === 'Enter' && void addQuickNote()}
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                disabled={!newQuickNote.trim()}
                onClick={() => void addQuickNote()}
              >
                Thêm
              </button>
            </div>
          </section>
        )}
      </div>
      {scanningBankQr && (
        <BankQrScan
          onClose={() => setScanningBankQr(false)}
          onPick={async ({ bin, accountNo: scannedAccountNo, reference }) => {
            const nextBank = { ...s.bank, bin, accountNo: scannedAccountNo, reference };
            if (!reference) delete nextBank.reference;
            await saveSettings({ bank: nextBank });
            setScanningBankQr(false);
            toast('Đã điền tài khoản. Hãy kiểm tra lại tên chủ tài khoản');
          }}
        />
      )}
    </Page>
  );
}
