import { useState } from 'react';
import { Modal } from '../../ui/Modal';

function splitNote(note: string): string[] {
  return note
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Kiểm tra một ghi chú nhanh đã có trong chuỗi ghi chú chưa (so khớp từng đoạn phân cách bằng dấu phẩy). */
export function hasQuickNote(note: string, chip: string): boolean {
  const target = chip.trim().toLowerCase();
  return target.length > 0 && splitNote(note).some((p) => p.toLowerCase() === target);
}

/** Bật/tắt một ghi chú nhanh trong chuỗi ghi chú, nối các phần bằng `, `. */
export function toggleQuickNote(note: string, chip: string): string {
  const clean = chip.trim();
  if (!clean) return note;
  const target = clean.toLowerCase();
  const parts = splitNote(note);
  const exists = parts.some((p) => p.toLowerCase() === target);
  const next = exists ? parts.filter((p) => p.toLowerCase() !== target) : [...parts, clean];
  return next.join(', ');
}

/** Hộp thoại chọn ghi chú nhanh và nhập ghi chú tự do cho một món trong giỏ. */
export function NoteModal({
  itemName,
  initialNote,
  quickNotes,
  onSave,
  onClose,
}: {
  itemName: string;
  initialNote: string;
  quickNotes: string[];
  onSave: (note: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(initialNote);

  const saveAndClose = () => {
    onSave(note.trim());
    onClose();
  };

  const clearAndClose = () => {
    onSave('');
    onClose();
  };

  return (
    <Modal
      title={`Ghi chú · ${itemName}`}
      onClose={saveAndClose}
      footer={
        <div className="flex items-center gap-2">
          {note.trim() && (
            <button type="button" className="btn-ghost shrink-0" onClick={clearAndClose}>
              Xóa ghi chú
            </button>
          )}
          <button type="button" className="btn-primary min-w-0 flex-1" onClick={saveAndClose}>
            Xong
          </button>
        </div>
      }
    >
      {quickNotes.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {quickNotes.map((q) => {
            const on = hasQuickNote(note, q);
            return (
              <button
                key={q}
                type="button"
                aria-pressed={on}
                className={`chip min-h-11 ${on ? 'chip-on' : ''}`}
                onClick={() => setNote((cur) => toggleQuickNote(cur, q))}
              >
                {q}
              </button>
            );
          })}
        </div>
      )}
      <input
        className="input"
        autoFocus={quickNotes.length === 0}
        placeholder="Ghi chú khác"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && saveAndClose()}
      />
    </Modal>
  );
}
